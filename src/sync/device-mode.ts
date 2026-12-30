export function isMobileDevice(){
 if(typeof navigator==='undefined')return false;
 const ua=navigator.userAgent;
 return (navigator as Navigator & {userAgentData?:{mobile:boolean}}).userAgentData?.mobile===true||
  /Android|iPhone|iPad|iPod|Mobile/i.test(ua)||(/Macintosh/i.test(ua)&&navigator.maxTouchPoints>1);
}
