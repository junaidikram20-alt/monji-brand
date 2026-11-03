export const absoluteImageLimit=20*1024*1024;
export function imageUploadLimit(){const size=Number(process.env.IMAGE_UPLOAD_MAX_BYTES||5*1024*1024);if(!Number.isSafeInteger(size)||size<1024||size>absoluteImageLimit)throw new Error('STORAGE_UNAVAILABLE');return size;}
