'use strict';
// Small self-contained XLSX writer: Open XML cells + uncompressed ZIP.
// All text is inlineStr, so user input is never interpreted as a formula.
window.SurveyExcel = (()=>{
 const enc=new TextEncoder();
 const xml=v=>String(v??'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
 const table=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0});
 function crc(bytes){let n=0xffffffff;for(const b of bytes)n=table[(n^b)&255]^(n>>>8);return (n^0xffffffff)>>>0}
 function header(size,values){const bytes=new Uint8Array(size),v=new DataView(bytes.buffer);for(const [offset,n,width] of values)width===2?v.setUint16(offset,n,true):v.setUint32(offset,n,true);return bytes}
 function zip(files){const pieces=[],central=[];let offset=0,centralSize=0;for(const [name,text] of Object.entries(files)){const filename=enc.encode(name),data=enc.encode(text),checksum=crc(data);const local=header(30,[[0,0x04034b50,4],[4,20,2],[6,0x800,2],[14,checksum,4],[18,data.length,4],[22,data.length,4],[26,filename.length,2]]);pieces.push(local,filename,data);const entry=header(46,[[0,0x02014b50,4],[4,20,2],[6,20,2],[8,0x800,2],[16,checksum,4],[20,data.length,4],[24,data.length,4],[28,filename.length,2],[42,offset,4]]);central.push(entry,filename);centralSize+=46+filename.length;offset+=30+filename.length+data.length}const count=Object.keys(files).length;return new Blob([...pieces,...central,header(22,[[0,0x06054b50,4],[8,count,2],[10,count,2],[12,centralSize,4],[16,offset,4]])],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})}
 function column(i){let s='';for(i++;i;i=Math.floor((i-1)/26))s=String.fromCharCode(65+(i-1)%26)+s;return s}
 function worksheet(rows){return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${rows[0].map((t,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+([10,16,24,24,16,22][i]||(/Image_ID/.test(t)?52:/方案详情/.test(t)?36:/？/.test(t)?35:22))+'" customWidth="1"/>').join('')}</cols><sheetData>${rows.map((row,r)=>`<row r="${r+1}" ht="${r?24:80}" customHeight="1">${row.map((v,c)=>{const cell=column(c)+(r+1);if(v===''||v==null)return '';return typeof v==='number'&&Number.isFinite(v)?`<c r="${cell}" s="${c===1?2:c===2||c===3?3:0}"><v>${v}</v></c>`:`<c r="${cell}" s="${r===0?1:0}" t="inlineStr"><is><t xml:space="preserve">${xml(v)}</t></is></c>`}).join('')}</row>`).join('')}</sheetData><autoFilter ref="A1:${column(rows[0].length-1)}${rows.length}"/></worksheet>`}
 function workbook(sheets){const ns='http://schemas.openxmlformats.org';const files={
  '[Content_Types].xml':`<?xml version="1.0"?><Types xmlns="${ns}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Relationship Id="styles" Type="${ns}/officeDocument/2006/relationships/styles" Target="styles.xml"/>${sheets.map((_,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`,
  '_rels/.rels':`<?xml version="1.0"?><Relationships xmlns="${ns}/package/2006/relationships"><Relationship Id="rId1" Type="${ns}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
  'xl/workbook.xml':`<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="${ns}/spreadsheetml/2006/main" xmlns:r="${ns}/officeDocument/2006/relationships"><sheets>${sheets.map((s,i)=>`<sheet name="${xml(s.name)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')}</sheets></workbook>`,
  'xl/styles.xml':'<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="[hh]:mm:ss"/><numFmt numFmtId="165" formatCode="yyyy-mm-dd hh:mm:ss"/></numFmts><fonts count="2"><font><sz val="10"/><name val="Microsoft YaHei"/></font><font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Microsoft YaHei"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF176551"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf fontId="1" fillId="2" borderId="0" numFmtId="0" xfId="0" applyFill="1" applyFont="1" applyAlignment="1"><alignment wrapText="1" vertical="center" horizontal="center"/></xf><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>',
  'xl/_rels/workbook.xml.rels' :`<?xml version="1.0"?><Relationships xmlns="${ns}/package/2006/relationships"><Relationship Id="styles" Type="${ns}/officeDocument/2006/relationships/styles" Target="styles.xml"/>${sheets.map((_,i)=>`<Relationship Id="rId${i+1}" Type="${ns}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')}</Relationships>`
 };sheets.forEach((s,i)=>files[`xl/worksheets/sheet${i+1}.xml`]=worksheet(s.rows));return zip(files)}
 return {workbook};
})();

function surveySheets(records,lookup){
  const groups=new Set(records.map(d=>d.code))
  const prefix=groups.size===1?records[0].code:'场景'
  const cols=['序号','总答题时长','问卷开始时间','问卷结束时间','受试者编号','业态类型',
    ...basic.map(x=>x[0].split('（')[0]),'收集模式']
  const metrics=['场景编号','Image_ID','方案详情',...(lookup?['抽样组别']:[]),'气味',
    '您认为当前公园场景的景观环境与上述消费方案的匹配程度如何？',
    '假设您在当前公园场景中活动，您是否愿意选择上述消费方案？',
    '如果您愿意选择该消费方案，您预估的消费频次是？']
  for(let i=1;i<=12;i++)cols.push(...metrics.map(m=>prefix+i+' '+m))
  const localTime=ms=>25569+(Math.floor(ms/1000)+28800)/86400
  const entries=[...records].sort((a,b)=>a.startedAt-b.startedAt||a.endedAt-b.endedAt||String(a.id).localeCompare(String(b.id)))
    .map((d,i)=>({d,seq:i+1})).sort((a,b)=>a.d.code.localeCompare(b.d.code)||a.seq-b.seq)
  const rows=entries.map(({d,seq})=>{
    const b=d.info
    const row=[seq,d.durationSeconds/86400,localTime(d.startedAt),localTime(d.endedAt),d.code,d.service,
      ...basic.slice(0,5).map((q,i)=>q[1][b['q'+(i+2)]-1]),
      b.q7.map(x=>basic[5][1][x-1]).join('；'),d.mode==='live'?'正式':'预览']
    for(const a of d.scenes){
      const src=lookup?.[a.id]
      const image=src?.[2]||imageIDs[a.id]
      row.push(a.id,image,src?.[4]||[d.service,a.plan.style,a.plan.price+'元'].join('｜'),
        ...(lookup?[src[6]]:[]),a.plan.odor,matchLabels[a.match+2],
        a.willing?'愿意消费':'不愿意消费',a.willing?frequency[4-a.freq]:'')
    }
    return row
  })
  return [{name:'全部问卷',rows:[cols,...rows]}]
}
