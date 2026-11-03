type Input=Pick<NodeJS.ReadStream,'isTTY'|'isRaw'|'setRawMode'|'setEncoding'|'resume'|'pause'|'on'|'once'|'off'>;
type Output=Pick<NodeJS.WriteStream,'isTTY'|'write'>;
export function requireTerminal(){if(!process.stdin.isTTY||!process.stdout.isTTY)throw new Error('PRIVATE_TERMINAL_REQUIRED');}

// Keep CRLF state and unread pasted input across prompts, including separate events.
export function createPrivateInput(input:Input,output:Output){
  let pending='',skipLF=false,active=false;
  return function read(label:string,maxLength=4096):Promise<string>{
    if(!input.isTTY||!output.isTTY)return Promise.reject(new Error('PRIVATE_TERMINAL_REQUIRED'));
    if(active)return Promise.reject(new Error('PRIVATE_INPUT_BUSY'));
    active=true;
    return new Promise((resolve,reject)=>{
      const previousRaw=Boolean(input.isRaw);let value='',escaping=false,done=false;
      function finish(error?:Error){
        if(done)return;done=true;active=false;
        input.off('data',onData);input.off('end',onEnd);input.off('error',onError);
        input.pause();input.setRawMode(previousRaw);output.write('\n');
        if(error){pending='';skipLF=false;reject(error);}else resolve(value);
      }
      function onEnd(){finish(new Error('CANCELLED'));}
      function onError(){finish(new Error('PRIVATE_INPUT_FAILED'));}
      function onData(chunk:string){
        const chars=Array.from(chunk);
        for(let index=0;index<chars.length;index++){
          const char=chars[index];
          if(skipLF){skipLF=false;if(char==='\n')continue;}
          if(char==='\u0003'||char==='\u0004'||char==='\u001a'){finish(new Error('CANCELLED'));return;}
          if(char==='\r'||char==='\n'){
            skipLF=char==='\r';pending=chars.slice(index+1).join('');finish();return;
          }
          if(char==='\u001b'){escaping=true;continue;}
          if(escaping){if(/[A-Za-z~]/.test(char))escaping=false;continue;}
          if(char==='\u007f'||char==='\b'){value=Array.from(value).slice(0,-1).join('');continue;}
          if(char==='\u0015'){value='';continue;}
          if(char.charCodeAt(0)<32)continue;
          value+=char;if(value.length>maxLength){finish(new Error('INPUT_TOO_LONG'));return;}
        }
      }
      input.setEncoding('utf8');input.setRawMode(true);
      // Attach before resume: Windows can deliver buffered data immediately.
      input.on('data',onData);input.once('end',onEnd);input.once('error',onError);
      output.write(`${label} (hidden): `);
      const buffered=pending;pending='';
      if(buffered)onData(buffered);
      if(!done)input.resume();
    });
  };
}
let reader:ReturnType<typeof createPrivateInput>|undefined;
export function privateInput(label:string,maxLength=4096){return (reader??=createPrivateInput(process.stdin,process.stdout))(label,maxLength);}
