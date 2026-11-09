#!/usr/bin/env python3
"""Generate reviewed ICS articles, vector figures and PDFs from canonical report JSON.
Run with the bundled Python (reportlab + pypdf). --check verifies byte-for-byte drift.
"""
import argparse, collections, hashlib, html, io, json, re, sys
from pathlib import Path
from datetime import datetime
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.utils import ImageReader
from reportlab.platypus import BaseDocTemplate, PageTemplate, Frame, Paragraph, Spacer, PageBreak, Table, TableStyle, KeepTogether, CondPageBreak
from reportlab.platypus.tableofcontents import TableOfContents
from reportlab.graphics.shapes import Drawing, Rect, String, Line, Polygon
from reportlab.graphics import renderSVG
from reportlab.pdfgen.canvas import Canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
import os
from pypdf import PdfReader

ROOT=Path(__file__).resolve().parents[1]
PROFILE=json.loads((ROOT/'reports/design.json').read_text())
INK=colors.HexColor(PROFILE['colors']['navy']); ACCENT=colors.HexColor(PROFILE['colors']['marigold']); PAPER=colors.HexColor(PROFILE['colors']['paper']); MUTED=colors.HexColor(PROFILE['colors']['muted']); LINK=PROFILE['colors']['link']; BORDER=colors.HexColor(PROFILE['colors']['line'])
BODY=colors.HexColor(PROFILE['colors']['body'])
W=512
# Embed actual fonts: PDF base-font substitution can render incorrect small caps.
font_dir=Path(os.environ.get('ICS_REPORT_FONT_DIR','/System/Library/Fonts/Supplemental'))
for alias,filename in [('ICS-Serif','Georgia.ttf'),('ICS-Serif-Bold','Georgia Bold.ttf'),('ICS-Serif-Italic','Georgia Italic.ttf'),('ICS-Serif-BoldItalic','Georgia Bold Italic.ttf'),('ICS-Sans','Arial.ttf'),('ICS-Sans-Bold','Arial Bold.ttf'),('ICS-Sans-Italic','Arial Italic.ttf')]:
 fontpath=font_dir/filename
 if not fontpath.exists():raise SystemExit('Supply licensed Georgia/Arial fonts through ICS_REPORT_FONT_DIR: missing '+str(fontpath))
 pdfmetrics.registerFont(TTFont(alias,str(fontpath)))
pdfmetrics.registerFontFamily('ICS-Serif',normal='ICS-Serif',bold='ICS-Serif-Bold',italic='ICS-Serif-Italic',boldItalic='ICS-Serif-BoldItalic')
pdfmetrics.registerFontFamily('ICS-Sans',normal='ICS-Sans',bold='ICS-Sans-Bold',italic='ICS-Sans-Italic',boldItalic='ICS-Sans-Bold')
REPLACEMENTS={'\u2011':'-','\u2013':'-','\u2014':' - ','\u2212':'-','\u2018':"'",'\u2019':"'",'\u201c':'"','\u201d':'"','\u2264':'<=','\u2265':'>=','\u2192':' -> ','\u00a0':' ','\u202f':' ','\u2082':'2','\u2083':'3'}
def clean(s):
 for a,b in REPLACEMENTS.items(): s=str(s).replace(a,b)
 return s

def dump(o): return json.dumps(o,ensure_ascii=False,sort_keys=True,indent=2)+'\n'
def checksum(o): return hashlib.sha256(dump(o).encode()).hexdigest()
def esc(s): return html.escape(clean(s),quote=True)
def jsx(s): return '{'+json.dumps(clean(s),ensure_ascii=False)+'}'

def load_research():
 packs=[json.loads(p.read_text()) for p in sorted((ROOT/'reports/research').glob('*.json'))]
 refs={}
 for pack in packs:
  for ref in pack.get('references',[]):
   if ref['id'] in refs and refs[ref['id']]!=ref: raise ValueError('Conflicting reference '+ref['id'])
   refs[ref['id']]=ref
 return packs,refs

def citation_order(report):
 order=[]
 for b in report['abstract']+[b for s in report['sections'] for b in s['blocks']]:
  for id in b.get('citations',[]):
   if id not in order: order.append(id)
 return order

def validate(report,refs):
 assert re.fullmatch('[a-z0-9-]+',report['slug'])
 assert report['series'] in ['ICS-ER','ICS-IA']
 assert re.fullmatch(r'1\.0(?:\.\d+)?',report['version'])
 assert len(report['sections'])>=8,'Insufficient report structure'
 assert 'clean label' not in dump(report).lower(),'Excluded comparator in report'
 ids=citation_order(report)
 for id in ids:
  assert id in refs, f'Unknown citation {id}'
  r=refs[id]; assert r['href'].startswith('https://')
  for f in ['authors','date','title','italicTitle']: assert f in r['apa'], (id,f)
 for b in report['abstract']+[b for s in report['sections'] for b in s['blocks']]:
  t=b.get('type','paragraph')
  assert t in ['paragraph','list','callout','table','figure','link'],t
  if t=='table': assert all(len(r)==len(b['columns']) for r in b['rows'])
  if t=='link': assert b['href'].startswith(('https://','/'))
 return ids

def wrap(text,n=60):
 import textwrap
 return textwrap.wrap(clean(text),width=n)

def make_diagram(kind):
 d=Drawing(W,280)
 d.add(Rect(0,0,W,280,fillColor=colors.white,strokeColor=None))
 if kind=='ecosystem-map':
  title='Evidence to action: distinct responsibilities'
  cells=[('HMI','Public literature','What has been measured?'),('TECRiD','Evidence integrity','Who issued this record?'),('VLE','Ingredient sourcing','Which lot fits this brief?'),('HMTc','Product certification','Does this scope qualify?')]
  d.add(String(20,252,title,fontName='ICS-Sans-Bold',fontSize=15,fillColor=INK))
  for i,(name,role,q) in enumerate(cells):
   x=20+(i%2)*246;y=142-(i//2)*94
   d.add(Rect(x,y,230,80,fillColor=PAPER,strokeColor=None));d.add(String(x+12,y+55,name,fontSize=15,fontName='ICS-Sans-Bold',fillColor=INK));d.add(String(x+12,y+35,role,fontSize=11,fillColor=colors.HexColor(LINK)));d.add(String(x+12,y+16,q,fontSize=10,fillColor=INK))
  d.add(String(20,20,'ICS: governance, institutional accountability and disclosed relationships',fontSize=10,fillColor=MUTED))
 else:
  d=Drawing(W,260);d.add(String(15,235,'A result becomes useful through a complete control chain',fontName='ICS-Sans-Bold',fontSize=14,fillColor=INK))
  labels=[('Define the lot','and decision'),('Select a defensible','sampling plan'),('Use a suitable','laboratory method'),('Authenticate','the issued record'),('Share within','the agreed scope'),('Review, act','and verify change')]
  for i,(a,b) in enumerate(labels):
   x=15+(i%3)*166;y=135-(i//3)*100
   d.add(Rect(x,y,150,76,fillColor=PAPER,strokeColor=BORDER))
   d.add(String(x+10,y+52,str(i+1).zfill(2),fontName='ICS-Sans-Bold',fontSize=11,fillColor=ACCENT))
   d.add(String(x+10,y+32,a,fontName='ICS-Sans',fontSize=10,fillColor=INK));d.add(String(x+10,y+16,b,fontName='ICS-Sans',fontSize=10,fillColor=INK))
  d.add(String(15,10,'ICS proposed operational workflow; authentication alone does not establish safety.',fontSize=9,fillColor=MUTED))
 return d

def make_figures(packs):
 figs={'ecosystem-map':make_diagram('ecosystem-map'),'evidence-chain':make_diagram('evidence-chain')}
 events=[]
 for p in packs: events+=p.get('events',[])
 # One event per canonical ID; coverage is explicitly selected, never a census.
 unique={e['id']:e for e in events if e.get('date')}
 counts=collections.Counter()
 for e in unique.values():
  try:
   dt=datetime.fromisoformat(e['date'][:10])
   if dt.year in [2023,2024,2025,2026] and (dt.month,dt.day)<=(11,9): counts[dt.year]+=1
  except ValueError: pass
 d=Drawing(W,280);d.add(String(20,255,'Selected documented developments, matched year-to-date',fontName='ICS-Sans-Bold',fontSize=13,fillColor=INK))
 maxv=max(counts.values(),default=1)
 for i,year in enumerate(range(2023,2027)):
  x=60+i*112;h=160*counts[year]/maxv
  d.add(Rect(x,60,60,h,fillColor=ACCENT,strokeColor=None));d.add(String(x+30,65+h,str(counts[year]),textAnchor='middle',fontSize=12,fillColor=INK));d.add(String(x+30,40,str(year),textAnchor='middle',fontSize=11,fillColor=INK))
 d.add(String(20,18,'Jan 1-Nov 9 each year. Selected register; counts reflect search coverage, not prevalence.',fontSize=9,fillColor=MUTED));figs['scrutiny-events']=d
 # A regulatory milestone timeline, no mixing measurements and policy instruments.
 milestones=[('2023-06','FDA apple-juice arsenic','Final guidance'),('2024-01','California AB 899 testing','Statutory duty'),('2025-01','FDA baby-food lead','Final guidance'),('2025-07','EU nickel: most categories','Maximum levels apply'),('2026-07','EU nickel: specified cereals','Maximum levels apply'),('2026-10','FDA baby-food cadmium','Draft guidance')]
 d=Drawing(W,345);d.add(String(20,322,'Selected regulatory milestones: legal status matters',fontName='ICS-Sans-Bold',fontSize=14,fillColor=INK))
 for i,(date,name,state) in enumerate(milestones):
  y=278-i*43;d.add(Line(90,y+12,90,y-27,strokeColor=BORDER));d.add(Rect(86,y-2,8,8,fillColor=ACCENT,strokeColor=None));d.add(String(20,y,date,fontSize=10,fillColor=MUTED));d.add(String(112,y+3,name,fontName='ICS-Sans-Bold',fontSize=11,fillColor=INK));d.add(String(112,y-12,state,fontSize=10,fillColor=MUTED))
 d.add(String(20,12,'Illustrative milestones through 9 November 2026; check scope and current primary text.',fontSize=9,fillColor=MUTED));figs['regulatory-timeline']=d
 measurements=[]
 for p in packs: measurements+=p.get('measurements',[])
 # Actual usable measurement keys are normalized below; retain all source records in data export.
 rows=[]
 for m in measurements:
  v=m.get('value'); product=m.get('product',''); unit=m.get('unit','')
  if isinstance(v,(int,float)) and 'cinnamon' in (product+' '+m.get('category','')).lower() and unit.lower() in ['ppm','mg/kg','mg/kg (ppm)']:
   rows.append((product,v,m['id']))
 rows=sorted(rows,key=lambda x:x[1])
 if rows:
  height=80+len(rows)*19;d=Drawing(W,height);d.add(String(12,height-22,'FDA alert samples: lead in ground cinnamon',fontName='ICS-Sans-Bold',fontSize=14,fillColor=INK))
  xmax=max(r[1] for r in rows)
  for i,(label,value,id) in enumerate(rows):
   y=height-53-i*19; label=clean(label).replace(' ground cinnamon','').replace(' Ground Cinnamon','')
   d.add(String(12,y,label[:43],fontSize=8.2,fillColor=INK));d.add(Rect(220,y-2,value/xmax*230,10,fillColor=ACCENT,strokeColor=None));d.add(String(457,y,f'{value:g}',fontSize=8.5,fillColor=INK))
  d.add(String(12,12,'Lead, mg/kg (ppm). Alert-selected samples; not a market ranking or current-lot guarantee.',fontSize=8.4,fillColor=MUTED));figs['cinnamon-lead']=d
 for drawing in figs.values():
  for item in drawing.contents:
   if isinstance(item,String) and item.fontName in ['Times-Roman','Helvetica']:
    item.fontName='ICS-Sans'
 return figs,{'method':'Selected documented developments, not a census; matched Jan 1-Nov 9 yearly counts. Measurement rows are alert-selected.', 'evidenceCutoff':'2026-11-09','events':list(unique.values()),'matchedYTDCounts':dict(counts),'measurements':measurements,'milestones':milestones,'regulations':[r for p in packs for r in p.get('regulations',[])],'sources':[{k:r[k] for k in ['id','label','href','apa']} for p in packs for r in p.get('references',[])]}

ST={
 'body':ParagraphStyle('Body',fontName='ICS-Serif',fontSize=10.5,leading=14.5,textColor=BODY,spaceAfter=8,allowWidows=0,allowOrphans=0),
 'small':ParagraphStyle('Small',fontName='ICS-Sans',fontSize=8.8,leading=12,textColor=MUTED,spaceAfter=7),
 'h1':ParagraphStyle('H1',fontName='ICS-Sans-Bold',fontSize=21,leading=25,textColor=INK,spaceBefore=20,spaceAfter=15,keepWithNext=True),
 'h2':ParagraphStyle('H2',fontName='ICS-Sans-Bold',fontSize=12,leading=16,textColor=INK,spaceBefore=10,spaceAfter=7,keepWithNext=True),
 'table':ParagraphStyle('Cell',fontName='ICS-Sans',fontSize=8.4,leading=11,textColor=BODY,spaceAfter=0),
 'th':ParagraphStyle('TH',fontName='ICS-Sans-Bold',fontSize=8.5,leading=11,textColor=INK,spaceAfter=0),
 'ref':ParagraphStyle('Ref',fontName='ICS-Sans',fontSize=8.5,leading=12,textColor=INK,spaceAfter=10,leftIndent=24,firstLineIndent=-24,splitLongWords=True),
}

def apa_text(r):
 a=r['apa'];author=a['authors'];title=a['title'];s=f"{author}{'' if author.endswith('.') else '.'} ({a['date']}). {title}{'' if title.endswith(('.', '?', '!')) else '.'}"
 if a.get('source'):s+=' '+a['source']
 for f in ['volume','issue','pages','articleNumber','publisher','description']:
  if a.get(f):s+=' '+str(a[f])+'.'
 return s.replace(' .','.')

def draw_cover(c,report,packagehash):
 c.setFillColor(colors.white);c.rect(0,0,612,792,stroke=0,fill=1)
 c.drawImage(ImageReader(str(ROOT/PROFILE['logo'])),50,704,width=300,height=100,mask='auto',preserveAspectRatio=True)
 c.setFillColor(colors.HexColor(PROFILE['colors']['navyDeep']));c.rect(0,360,612,340,stroke=0,fill=1)
 c.setFillColor(ACCENT);c.rect(50,669,28,3,stroke=0,fill=1)
 def block(text,y,font='ICS-Sans',size=10,leading=14,color=INK):
  style=ParagraphStyle('CoverBlock',fontName=font,fontSize=size,leading=leading,textColor=color)
  p=Paragraph(esc(text),style);_,height=p.wrap(512,700);p.drawOn(c,50,y-height);return y-height
 y=block('HEAVY METALS SPECIAL REPORT  /  '+report['audiences'][0].upper(),652,'ICS-Sans-Bold',9,13,ACCENT)
 y=block(report['title'],y-24,'ICS-Sans-Bold',34,37,colors.white)
 y=block(report['subtitle'],y-22,'ICS-Serif',12,17,colors.HexColor('#d3dbe6'))
 y=block('Version '+report['version']+' | Published 9 November 2026 | Evidence cutoff '+report['evidenceCutoff'],y-25,'ICS-Sans',8.5,12,colors.HexColor('#d3dbe6'))
 if y<380:raise ValueError('Cover content exceeds navy panel: '+report['slug'])
 y=block('A practical evidence review and adoption guide for decision-makers. Public sources, explicit limitations, and tools that can be put to work.',315,'ICS-Serif',11,16)
 y=block('Institute of Contaminant Standards is the institutional publisher and is affiliated with the ecosystem discussed in this report. See the disclosure and methods sections.',y-25,'ICS-Sans',9,13,MUTED)
 y=block('Free HTML edition and current PDF: https://contaminantstandards.com/articles/'+report['slug'],y-25,'ICS-Sans',8.5,12,colors.HexColor(LINK))
 block('Publication package SHA-256: '+packagehash,y-22,'ICS-Sans',8,11,MUTED)

def build_pdf(report,refs,figs,packagehash):
 numbers={r['id']:i+1 for i,r in enumerate(refs)}
 def cite(b):
  n=sorted(numbers[id] for id in b.get('citations',[]))
  return (' <super><font size="8">'+','.join(f'<link href="#ref-{i}" color="{LINK}">[{i}]</link>' for i in n)+'</font></super>') if n else ''
 def para(text,style='body',suffix=''): return Paragraph(esc(text)+suffix,ST[style])
 buffer=io.BytesIO()
 class Doc(BaseDocTemplate):
  def afterFlowable(self,flow):
   if getattr(flow,'_toc_key',None):
    self.canv.bookmarkPage(flow._toc_key);self.canv.addOutlineEntry(flow.getPlainText(),flow._toc_key,0,False);self.notify('TOCEntry',(0,flow.getPlainText(),self.page,flow._toc_key))
 def page(c,doc):
  c.saveState()
  if doc.page==1:
   draw_cover(c,report,packagehash)
  else:
   c.setStrokeColor(INK);c.setLineWidth(.5);c.line(50,749,562,749);c.setFont('ICS-Sans',8);c.setFillColor(MUTED);c.drawString(50,760,'ICS  /  HEAVY METALS SPECIAL REPORTS');c.drawRightString(562,760,'2026  /  '+report['audiences'][0].upper())
   c.line(50,40,562,40);c.drawString(50,27,report['identifier']+'  |  v'+report['version']);c.drawRightString(562,27,str(doc.page))
  c.restoreState()
 doc=Doc(buffer,invariant=1,pagesize=(612,792),leftMargin=50,rightMargin=50,topMargin=60,bottomMargin=55,title=clean(report['title']),author='Institute of Contaminant Standards',subject='Publication package SHA-256: '+packagehash)
 doc.addPageTemplates(PageTemplate('report',frames=[Frame(50,55,512,677,id='normal',leftPadding=0,rightPadding=0,topPadding=0,bottomPadding=0)],onPage=page))
 story=[Spacer(1,640),PageBreak(),para('Contents','h1')]
 toc=TableOfContents();toc.levelStyles=[ParagraphStyle('TOC',fontName='ICS-Sans',fontSize=9.5,leading=13,textColor=INK,spaceBefore=4,leftIndent=0,firstLineIndent=0)]
 story.extend([toc,Spacer(1,20),para('Read the executive summary first. Use the operational sections as working templates. The references resolve the evidence behind the report; the methods state the limits of the search.','small'),PageBreak()])
 def heading(title,key):
  p=para(title,'h1');p._toc_key=key;return p
 story.append(heading('Executive summary','executive-summary'))
 for b in report['abstract']:story.append(para(b['text'],suffix=cite(b)))
 for i,s in enumerate(report['sections'],1):
  story.append(CondPageBreak(120));story.append(heading(f'{i:02d}  {s["title"]}',s['id']))
  for b in s['blocks']:
   t=b['type']
   if t=='paragraph':story.append(para(b['text'],suffix=cite(b)))
   elif t=='link':story.append(Paragraph('<link href="'+html.escape(b['href'],quote=True)+'" color="' + LINK + '">'+esc(b['text'])+'</link>',ST['body']))
   elif t=='list':
    for item in b['items']:story.append(Paragraph('• '+esc(item),ST['body']))
    if b.get('citations'):story.append(Paragraph(cite(b),ST['small']))
   elif t=='callout':
    content=[para(b['title'],'h2'),para(b['text'],suffix=cite(b))]
    box=Table([[content]],colWidths=[W]);box.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,-1),PAPER),('LEFTPADDING',(0,0),(-1,-1),14),('RIGHTPADDING',(0,0),(-1,-1),14),('TOPPADDING',(0,0),(-1,-1),6),('BOTTOMPADDING',(0,0),(-1,-1),9)]));story.extend([Spacer(1,6),box,Spacer(1,12)])
   elif t=='table':
    if b.get('caption'):story.append(para(b['caption'],'small',cite(b)))
    data=[[para(c,'th') for c in b['columns']]]+[[para(c,'table') for c in row] for row in b['rows']]
    table=Table(data,colWidths=[W/len(b['columns'])]*len(b['columns']),repeatRows=1,hAlign='LEFT')
    table.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,0),PAPER),('VALIGN',(0,0),(-1,-1),'TOP'),('LINEBELOW',(0,0),(-1,0),.7,INK),('LINEBELOW',(0,1),(-1,-1),.3,BORDER),('TOPPADDING',(0,0),(-1,-1),8),('BOTTOMPADDING',(0,0),(-1,-1),8),('LEFTPADDING',(0,0),(-1,-1),8),('RIGHTPADDING',(0,0),(-1,-1),8)]));story.extend([table,Spacer(1,14)])
   elif t=='figure':
    drawing=figs[b['figureId']];story.extend([KeepTogether([drawing,para(b['caption'],'small',cite(b))]),Spacer(1,10)])
 story.extend([CondPageBreak(150),heading('References','references')])
 for i,r in enumerate(refs,1):
  bib=esc(apa_text(r))
  if r['apa'].get('italicTitle'):bib=bib.replace(esc(r['apa']['title'].rstrip('.')), '<i>'+esc(r['apa']['title'].rstrip('.'))+'</i>',1)
  txt=f'<a name="ref-{i}"/>[{i}] '+bib+' <link href="'+html.escape(r['href'],quote=True)+'" color="' + LINK + '">'+esc(r['href'])+'</link>'
  story.append(KeepTogether([Paragraph(txt,ST['ref'])]))
 doc.multiBuild(story)
 return buffer.getvalue()

def generate_article(report,refs,figs):
 def c(b): return ('<Cite ids={'+json.dumps(b.get('citations',[]))+'} />') if b.get('citations') else ''
 out=['// Generated from reports/'+report['slug']+'/report.json. Do not edit directly.',
 'import { SiteFrame } from "../../site-chrome";',
 'import { ReportTracking } from "../../report-tracking";',
 'import { publications } from "../../site-data";',
 'import referenceData from "./references.json";',
 'import { PublicationHeader, PublicationFooter, PublicationJsonLd, ArticleSection, createCite, publicationMetadata, type PublicationReference } from "../article-tools";',
 'const references: PublicationReference[] = referenceData;',
 'const Cite = createCite(references);',
 'const article = publications.find(p => p.slug === '+json.dumps(report['slug'])+')!;',
 'export async function generateMetadata() { return publicationMetadata(article); }',
 'export default function ReportPage() { return <SiteFrame><main className="publication-page" data-report-version="'+report['version']+'">',
 '<ReportTracking reportSlug='+json.dumps(report['slug'])+' />',
 '<PublicationJsonLd record={article} keywords={'+json.dumps(['heavy metals','special report']+report['audiences'])+'} />',
 '<PublicationHeader record={article} dek='+json.dumps(report['subtitle'])+' />',
 '<div className="paper-body"><nav className="report-contents" aria-label="Report contents"><b>IN THIS REPORT</b><ol>']
 for s in report['sections']:out.append('<li><a href="#'+s['id']+'">'+jsx(s['title'])+'</a></li>')
 out.append('</ol></nav><section className="paper-abstract"><span>Executive summary</span><div>')
 for b in report['abstract']:out.append('<p>'+jsx(b['text'])+c(b)+'</p>')
 out.append('</div></section>')
 for i,s in enumerate(report['sections'],1):
  out.append('<div id="'+s['id']+'"><ArticleSection number="'+f'{i:02d}'+'" title='+json.dumps(s['title'])+'>')
  for b in s['blocks']:
   t=b['type']
   if t=='paragraph':out.append('<p>'+jsx(b['text'])+c(b)+'</p>')
   elif t=='list':out.append('<ul>'+''.join('<li>'+jsx(item)+'</li>' for item in b['items'])+'</ul>'+('<p>'+c(b)+'</p>' if b.get('citations') else ''))
   elif t=='callout':out.append('<aside className="report-callout"><h3>'+jsx(b['title'])+'</h3><p>'+jsx(b['text'])+c(b)+'</p></aside>')
   elif t=='link':out.append('<p><a className="article-open" href='+json.dumps(b['href'])+'>'+jsx(b['text'])+'</a></p>')
   elif t=='figure':out.append('<figure className="report-figure"><img src="/reports/figures/'+b['figureId']+'.svg" alt='+json.dumps(clean(b['caption']))+' width={512} height={'+str(figs[b['figureId']].height)+'} loading="lazy" /><figcaption>'+jsx(b['caption'])+c(b)+'<br /><a href="/reports/figures/'+b['figureId']+'.svg">Open full-size figure</a></figcaption></figure>')
   elif t=='table':
    out.append('<div className="paper-table-wrap" tabIndex={0} role="region" aria-label='+json.dumps(clean(b.get('caption','Data table')))+'><table className="paper-table"><caption>'+jsx(b.get('caption',''))+c(b)+'</caption><thead><tr>'+''.join('<th scope="col">'+jsx(col)+'</th>' for col in b['columns'])+'</tr></thead><tbody>')
    for row in b['rows']:out.append('<tr>'+''.join('<td>'+jsx(col)+'</td>' for col in row)+'</tr>')
    out.append('</tbody></table></div>')
  out.append('</ArticleSection></div>')
 out.append('<PublicationFooter record={article} references={references} /></div></main></SiteFrame>; }')
 return '\n'.join(out)+'\n'

def main():
 ap=argparse.ArgumentParser();ap.add_argument('--check',action='store_true');ap.add_argument('--slug');args=ap.parse_args()
 packs,allrefs=load_research();figs,chartdata=make_figures(packs)
 packages=[];outputs={}
 for file in sorted((ROOT/'reports').glob('*/report.json')):
  r=json.loads(file.read_text());ids=validate(r,allrefs);refs=[{k:allrefs[id][k] for k in ['id','label','href','apa']} for id in ids]
  r['identifier']=r.get('identifier',('ICS-ER' if r['series']=='ICS-ER' else 'ICS-IA')+'-2026-'+{'retailers-contaminant-assurance':'002','brands-heavy-metals-competitive-proof':'003','ingredient-suppliers-evidence-ready':'004','vle-ingredient-sourcing':'006','tecrid-verifiable-laboratory-evidence':'007'}[r['slug']])
  packagehash=checksum({'report':r,'references':refs,'chartdata':chartdata,'renderProfile':PROFILE})
  words=len(re.findall(r'\b\w+\b',' '.join(b.get('text','')+' '+ ' '.join(b.get('items',[]))+' '+str(b.get('rows','')) for b in r['abstract']+[b for s in r['sections'] for b in s['blocks']])))
  record={'slug':r['slug'],'identifier':r['identifier'],'series':r['series'],'number':r['identifier'].split('-')[-1],'title':r['title'],'shortTitle':r['title'],'description':r['subtitle'],'topic':'Heavy metals special reports','datePublished':r['datePublished'],'dateModified':r['datePublished'],'readingTime':str(max(1,round(words/220)))+' min read','author':'ics','audiences':r['audiences'],'reportVersion':r['version'],'evidenceCutoff':r['evidenceCutoff'],'pdfHref':'/reports/'+r['slug']+'/'+r['version']+'.pdf','sourceChecksum':packagehash}
  packages.append(record)
  if args.slug and args.slug!=r['slug']:continue
  pdf=build_pdf(r,refs,figs,packagehash);pages=len(PdfReader(io.BytesIO(pdf)).pages)
  outputs[ROOT/'app/articles'/r['slug']/'page.tsx']=generate_article(r,refs,figs).encode()
  outputs[ROOT/'app/articles'/r['slug']/'references.json']=dump(refs).encode()
  outputs[ROOT/'public/reports'/r['slug']/(r['version']+'.pdf')]=pdf
  outputs[ROOT/'reports'/r['slug']/'build.json']=dump({'slug':r['slug'],'words':words,'pages':pages,'references':len(refs),'sourceChecksum':packagehash,'pdfSha256':hashlib.sha256(pdf).hexdigest()}).encode()
  historypath=ROOT/'reports'/r['slug']/'revisions.json'
  revisions=json.loads(historypath.read_text()) if historypath.exists() else []
  current={'version':r['version'],'published':r['datePublished'],'evidenceCutoff':r['evidenceCutoff'],'description':r.get('revisionDescription','Initial public edition.'),'sourceChecksum':packagehash,'pdfSha256':hashlib.sha256(pdf).hexdigest(),'pdfHref':record['pdfHref']}
  revisions=[entry for entry in revisions if entry['version']!=r['version']]+[current]
  outputs[historypath]=dump(revisions).encode()
  outputs[ROOT/'public/reports'/r['slug']/'history.json']=dump(revisions).encode()
  print(r['slug'],f'{words} words / {pages} pages / {len(refs)} references')
 for id,fig in figs.items():
  svg=renderSVG.drawToString(fig)
  for family in ['ICS-Sans-Bold','ICS-Sans-Italic','ICS-Sans']:svg=svg.replace(family,'Arial')
  outputs[ROOT/'public/reports/figures'/(id+'.svg')]=svg.encode()
 outputs[ROOT/'public/reports/data/selected-evidence-register.json']=dump(chartdata).encode()
 registry=ROOT/'app/site-data.ts';text=registry.read_text();block='  // BEGIN GENERATED REPORTS\n'+''.join('  '+re.sub(r'"([A-Za-z][A-Za-z0-9]*)":',r'\1:',json.dumps(p,ensure_ascii=False))+',\n' for p in packages)+'  // END GENERATED REPORTS';text=re.sub(r'  // BEGIN GENERATED REPORTS.*?  // END GENERATED REPORTS',lambda m:block,text,flags=re.S);outputs[registry]=text.encode()
 failures=[]
 for path,data in outputs.items():
  if args.check:
   if not path.exists() or path.read_bytes()!=data:failures.append(str(path.relative_to(ROOT)))
  else:path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes(data)
 if failures:raise SystemExit('Generated output drift: '+', '.join(failures))
 if args.check:print('All generated outputs match canonical sources.')
if __name__=='__main__':main()
