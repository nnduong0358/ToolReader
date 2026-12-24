export interface ImageDimensions {width:number;height:number}
function valid(width:number,height:number):ImageDimensions|undefined{return width>0&&height>0&&width<=100000&&height<=100000?{width,height}:undefined;}
/** Read intrinsic raster dimensions without decoding the pixels. */
export async function imageDimensions(blob:Blob):Promise<ImageDimensions|undefined>{
 const bytes=new Uint8Array(await blob.slice(0,128*1024).arrayBuffer());const view=new DataView(bytes.buffer);
 if(bytes.length>=24&&bytes[0]===0x89&&bytes[1]===0x50&&bytes[2]===0x4e&&bytes[3]===0x47)return valid(view.getUint32(16),view.getUint32(20));
 if(bytes.length>=10&&bytes[0]===0x47&&bytes[1]===0x49&&bytes[2]===0x46)return valid(view.getUint16(6,true),view.getUint16(8,true));
 if(bytes[0]===0xff&&bytes[1]===0xd8){
  for(let i=2;i+8<bytes.length;){if(bytes[i++]!==0xff)break;while(bytes[i]===0xff)i++;const marker=bytes[i++];if(marker===0xda||marker===0xd9||i+2>bytes.length)break;const length=view.getUint16(i);if(length<2||i+length>bytes.length)break;if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)&&length>=7)return valid(view.getUint16(i+5),view.getUint16(i+3));i+=length;}
 }
 if(bytes.length>=30&&String.fromCharCode(...bytes.subarray(0,4))==='RIFF'&&String.fromCharCode(...bytes.subarray(8,16))==='WEBPVP8X')return valid(1+bytes[24]+(bytes[25]<<8)+(bytes[26]<<16),1+bytes[27]+(bytes[28]<<8)+(bytes[29]<<16));
}
