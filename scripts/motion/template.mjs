import {readFileSync, existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {masterHash} from './portable.js';

const root=import.meta.dirname;
const digest=data=>createHash('sha256').update(data).digest('hex');
const read=file=>readFileSync(file,'utf8').replaceAll('\r\n','\n');
const shared=process.env.MOTION_LAB_MASTER ||
  (process.platform==='win32' && 'E:/Vibe Coding/.codex/templates/astra-animation-audit.html');

export function stripExample(html){
  for(const [id,empty] of [['audit-config','{}'],['audit-data','[]']]){
    const tag='<script type="application/json" id="'+id+'">';
    const pos=html.indexOf(tag),start=pos+tag.length,end=html.indexOf('</script>',start);
    assert(pos>=0 && end>=start && html.lastIndexOf(tag)===pos,'Invalid '+id);
    html=html.slice(0,start)+empty+html.slice(end);
  }
  return html.replace(/^ +$/gm,'').trimEnd()+'\n';
}

// Save page uses outerHTML. Browsers expand boolean attributes and SVG tags.
export function reviewHash(page){
  const html=stripExample(page);
  const script=html.indexOf('<script>');
  assert(script>=0,'Missing Motion Lab script');
  const markup=html.slice(0,script).replaceAll('=""','').replace(/>\s+</g,'><')
    .replace(/<(rect|path|circle|line)( [^>]*?)\/>/g,'<$1$2></$1>');
  return digest(markup+html.slice(script).trimEnd().replace(/>\s+<\/body>\s*<\/html>$/, '></body></html>'));
}

export function checkTemplate(compareShared=true){
  const live=['app.js','index.html','reviewTools.js','portable.js'].map(file=>read(resolve(root,file)));
  assert.equal(digest(JSON.stringify(live)),'0cb8e56e8af3714fb5b2109f6fddb526e948acfb47bce4e439fb8b769cd94308','Live controls changed. Check both players and update the pin.');
  const shell=read(resolve(root,'portable.html'));
  assert.equal(digest(shell),'873a7bfdbedde2639fde2001b2c5b5701a66590657b57f79660d06693fa29e8e','Unexpected Motion Lab interface. Review changes and update the pin.');
  assert.equal(digest(stripExample(shell)),digest(shell),'Remove private example data');
  if(compareShared && shared && (process.env.MOTION_LAB_MASTER || existsSync(shared))){
    assert.equal(digest(readFileSync(shared)),masterHash,'Shared master changed. Reconcile before review.');
    assert.equal(digest(readFileSync(shared.replace(/\.html$/, '/README.md'))),'2126239b13c22349c90aa226d0a57ba88a175b99620328599a4c10d0849236bc','Shared guide changed. Review before handoff.');
    assert.equal(digest(stripExample(read(shared))),digest(shell),'Shared controls differ');
  }
  return digest(shell);
}

if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const hash=checkTemplate();
  for(const page of process.argv.slice(2))
    assert.equal(reviewHash(read(page)),reviewHash(read(resolve(root,'portable.html'))),'Stale review interface in '+page);
  console.log('Motion Lab interface verified',hash);
}
