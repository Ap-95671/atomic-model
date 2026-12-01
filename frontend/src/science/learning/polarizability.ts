import data from './qm9-polarizability.json';
import { ridge } from './models';

export const qm9Version=data.version;
export const qm9Source='https://api.figshare.com/v2/articles/1057646';
const coverageTarget=.9;

function row(values:number[]){
  const [id,c,h,n,o,f,reference]=values;
  return {id,counts:[c,h,n,o,f],reference,formula:[c,h,n,o,f].map((count,i)=>count?'CHNOF'[i]+(count===1?'':count):'').join('')};
}
const records=data.records.map(row);
export function polarizabilityBenchmark(){
  const train=records.slice(0,data.trainingEnd),calibration=records.slice(data.trainingEnd,data.calibrationEnd),test=records.slice(data.calibrationEnd);
  const features=(counts:number[])=>[1,...counts];
  const mean=train.reduce((sum,record)=>sum+record.reference,0)/train.length;
  const weights=ridge(train.map(record=>features(record.counts)),train.map(record=>record.reference),.01);
  const predict=(counts:number[])=>features(counts).reduce((sum,value,i)=>sum+weights[i]*value,0);
  const errors=calibration.map(record=>Math.abs(predict(record.counts)-record.reference)).sort((a,b)=>a-b);
  const radius=errors[Math.min(errors.length-1,Math.ceil((errors.length+1)*coverageTarget)-1)];
  const heldOut=test.map(record=>{
    const prediction=predict(record.counts),lower=Math.max(0,prediction-radius),upper=prediction+radius;
    return {...record,prediction,lower,upper,error:prediction-record.reference};
  });
  const mae=heldOut.reduce((sum,record)=>sum+Math.abs(record.error),0)/heldOut.length;
  const rmse=Math.sqrt(heldOut.reduce((sum,record)=>sum+record.error**2,0)/heldOut.length);
  const baselineMae=heldOut.reduce((sum,record)=>sum+Math.abs(mean-record.reference),0)/heldOut.length;
  const coverage=heldOut.filter(({reference,lower,upper})=>reference>=lower&&reference<=upper).length/heldOut.length;
  return {version:qm9Version,trainCount:train.length,calibrationCount:calibration.length,heldOut,weights,mae,rmse,baselineMae,radius,coverage,coverageTarget};
}
