import {EventEmitter} from 'node:events';
import {describe,it,expect} from 'vitest';
import {createPrivateInput} from '../../scripts/lib/private-input';
function terminal(onResume?:()=>void){
  let written='';
  const input=Object.assign(new EventEmitter(),{isTTY:true,isRaw:false,setRawMode(value:boolean){this.isRaw=value;return this;},setEncoding(){return this;},resume(){onResume?.();return this;},pause(){return this;}});
  const output={isTTY:true,write(value:string){written+=value;return true;}};
  return {input,read:createPrivateInput(input as unknown as NodeJS.ReadStream,output as NodeJS.WriteStream),written:()=>written};
}
describe('Windows-compatible private terminal input',()=>{
  it('does not treat a split Windows CRLF as an empty next answer',async()=>{
    const t=terminal();const name=t.read('Name');t.input.emit('data','Fixture Owner\r');expect(await name).toBe('Fixture Owner');
    const email=t.read('Email');let completed=false;void email.then(()=>{completed=true;});t.input.emit('data','\n');await Promise.resolve();expect(completed).toBe(false);
    t.input.emit('data','fixture@example.test\r\n');expect(await email).toBe('fixture@example.test');
    const password=t.read('Password');t.input.emit('data','Fixture-password-123\r\n');expect(await password).toBe('Fixture-password-123');
    expect(t.written()).not.toContain('Fixture');expect(t.written()).not.toContain('fixture@');expect(t.input.isRaw).toBe(false);expect(t.input.listenerCount('data')).toBe(0);
  });
  it('retains pasted answers following Enter in the same data event',async()=>{
    const t=terminal();const first=t.read('Name');t.input.emit('data','Fixture Owner\r\nfixture@example.test\r\nFixture-password-123\r\nFixture-password-123\r\n');
    expect(await first).toBe('Fixture Owner');expect(await t.read('Email')).toBe('fixture@example.test');expect(await t.read('Password')).toBe('Fixture-password-123');expect(await t.read('Confirm')).toBe('Fixture-password-123');expect(t.written()).not.toContain('Fixture');
  });
  it('installs the data listener before resuming buffered Windows input',async()=>{
    const t=terminal(()=>t.input.emit('data','Buffered fixture\n'));expect(await t.read('Name')).toBe('Buffered fixture');
  });
  it('supports LF, Unicode, backspace and Ctrl+U without echo',async()=>{
    const t=terminal();const first=t.read('Name');t.input.emit('data','discard\u0015اسامہX\b قاسم\n');expect(await first).toBe('اسامہ قاسم');expect(t.written()).not.toContain('اسامہ');
  });
  it('rejects excessive input and restores terminal state',async()=>{
    const t=terminal();const answer=t.read('Password',16);t.input.emit('data','X'.repeat(17));await expect(answer).rejects.toThrow('INPUT_TOO_LONG');expect(t.input.isRaw).toBe(false);
  });
  it('cancels safely and clears buffered input',async()=>{
    const t=terminal();const answer=t.read('Password');t.input.emit('data','dummy\u0003');await expect(answer).rejects.toThrow('CANCELLED');expect(t.input.isRaw).toBe(false);expect(t.written()).not.toContain('dummy');
  });
  it('refuses noninteractive input',async()=>{
    const t=terminal();t.input.isTTY=false;await expect(t.read('Password')).rejects.toThrow('PRIVATE_TERMINAL_REQUIRED');
  });
});
