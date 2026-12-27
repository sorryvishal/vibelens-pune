// A reading's accuracy is an estimated uncertainty in metres, not a guarantee.
export function proximity(km:number|undefined,accuracy:number|undefined,radius:number){
 if(!radius)return 'inside'
 if(accuracy===undefined||!Number.isFinite(accuracy)||accuracy<0||accuracy>=radius*1000)return 'coarse'
 if(km===undefined||!Number.isFinite(km))return 'unknown'
 if(km+accuracy/1000<=radius)return 'inside'
 return km-accuracy/1000>radius?'outside':'boundary'
}
