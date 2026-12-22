// Shared Motion Lab master SHA-256 (including its original example).
export const masterHash='b399b365994359af3aa7d5a559ce53151b66ae7c41978606c93faa37f78df2ad';

// A playlist alias can differ from the recorded name. Use the recording
// for playback, and the existing library identity for separate offline notes.
export function portableConfig({lib,entry,take,changes,guide,frame,point,actor,mode,angle,camera,player,boss}){
  const name=take.spec.name;
  const [original,candidate]=take.labels??['Game','Astra'];
  const pair=!!take.corrected;
  return {
    title:'Motion Lab',brand:'gcd',edition:'Astra 6.3',stage:lib.title,round:lib.round??'Review',
    actors:{player,boss},builds:pair?{Game:original,Astra:candidate}:{Game:original},
    baseline:'Game',candidate:pair?'Astra':'Game',measured:pair,
    cameras:{[angle]:camera},
    takes:{[name]:{title:entry.title??name,group:entry.group,changes,actor,frame,point,review:guide}},
    start:{take:name,cam:angle,frame,point,actor,build:pair&&mode!=='before'?'Astra':'Game'},
    autoplay:false,notesKey:'portable-'+lib.scope+'-'+entry.name
  };
}

// captureExport escapes less-than characters before building its Blob.
// Keep embedded footage in chunks, even for a several-hundred-MB pair.
export function embedPage(shell,config,data){
  const marker='id="audit-data">[]</script>';
  const slot='id="audit-config">{}</script>';
  const pos=shell.indexOf(marker);
  if(pos<0||!shell.slice(0,pos).includes(slot))throw Error('Invalid portable viewer');
  const start=pos+'id="audit-data">'.length;
  const json=JSON.stringify(config).replaceAll('<','\\u003c');
  const head=shell.slice(0,start).replace(slot,()=>'id="audit-config">'+json+'</script>');
  return new Blob([head,data,shell.slice(start+2)],{type:'text/html;charset=utf-8'});
}

export async function portablePage(config,data,signal){
  const response=await fetch(new URL('./portable.html',import.meta.url),{signal,cache:'no-store'});
  if(!response.ok)throw Error('Portable viewer unavailable');
  return embedPage(await response.text(),config,data);
}
