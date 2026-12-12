import { createInterface } from 'node:readline/promises';
import { parse } from './src/agent.mjs';
async function run(text){
  try{const frame=await parse(text);console.log(JSON.stringify(frame,null,2));if(frame.follow_up)console.log(frame.follow_up+' 请重新输入完整需求。');return true;}
  catch(error){console.error(error.message);return false;}
}
if(process.argv.length>2){if(!await run(process.argv.slice(2).join(' ')))process.exitCode=1;}
else{const rl=createInterface({input:process.stdin,output:process.stdout});
  console.log('单轮 MVP：每次输入完整地点需求，/exit 退出。');
  try{while(true){const line=(await rl.question('> ')).trim();if(line==='/exit')break;if(line)await run(line);}}
  catch(error){if(error.code!=='ERR_USE_AFTER_CLOSE')throw error;}finally{rl.close();}
}
