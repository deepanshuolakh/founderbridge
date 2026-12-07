from pypdf import PdfReader
from pathlib import Path
from difflib import SequenceMatcher
from urllib.parse import urlparse
import re,json,hashlib
import argparse
parser=argparse.ArgumentParser(description='Extract a conservative, review-required subset of a spreadsheet PDF. Requires pypdf. No contact verification or sending occurs.')
parser.add_argument('pdf',type=Path)
parser.add_argument('output',type=Path)
args=parser.parse_args()
source=args.pdf
if source.stat().st_size>30*1024*1024:raise ValueError('PDF exceeds 30 MB')
out=[];company_urls=0;poc_urls=0;rejected=0
for page_num,page in enumerate(PdfReader(source).pages,1):
 runs=[]
 def visit(t,cm,tm,f,s):
  t=' '.join(t.split())
  if t:runs.append({'x':tm[4],'y':tm[5],'text':t})
 page.extract_text(visitor_text=visit)
 anchors=[]
 for j,r in enumerate(runs):
  m=re.fullmatch(r'https?://(?:www\.)?linkedin\.com/company/([^/?\s]+)/?(?:\?[^\s]*)?',r['text'],re.I)
  if m:anchors.append((j,m.group(1),r))
 company_urls+=len(anchors);poc_urls+=sum('linkedin.com/in/' in r['text'].lower() for r in runs)
 for ai,(idx,slug,anchor) in enumerate(anchors):
  norm=lambda s:re.sub('[^a-z0-9]','',s.lower())
  candidates=[r for r in runs[max(0,idx-8):idx] if abs(r['y']-anchor['y'])<2 and r['x']<anchor['x']-80 and not re.fullmatch(r'[\d\W]+',r['text']) and 'http' not in r['text'] and len(r['text'])<180]
  if not candidates:continue
  score=lambda r:SequenceMatcher(None,norm(r['text']),norm(slug)).ratio()
  name=max(candidates,key=score)
  if score(name)<.48:continue
  end=anchors[ai+1][0] if ai+1<len(anchors) else len(runs)
  # A new low-column company/representative cell ends this source group,
  # including companies which have no LinkedIn URL. Never carry a group across pages.
  for k in range(idx+1,end):
   if runs[k]['x']<900:end=k;break
  for j in range(idx+1,end):
   row=runs[j]
   if not re.fullmatch(r'https?://(?:[\w-]+\.)?linkedin\.com/in/[^\s]+',row['text'],re.I):continue
   if j<2:continue
   role,person=runs[j-1],runs[j-2]
   if not(person['x']+30<role['x'] and role['x']+30<row['x'] and abs(role['y']-row['y'])<22 and abs(person['y']-row['y'])<35):rejected+=1;continue
   if len(person['text'])>120 or len(role['text'])>300 or '@' in person['text'] or 'http' in person['text'] or not re.search('[a-zA-Z]',person['text']):rejected+=1;continue
   emails=[]
   for r in runs[j+1:min(j+7,end)]:
    if abs(r['y']-row['y'])>2 or r['x']<row['x']+80:break
    t=r['text'].strip().lower()
    if re.fullmatch(r'[a-z0-9.!#$%&\x27*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}',t):emails.append(t)
   if len(emails)>4:rejected+=1;continue
   out.append({'company':name['text'],'companyLinkedin':anchor['text'],'person':person['text'],'role':role['text'],'linkedin':row['text'],'emails':list(dict.fromkeys(emails)),'page':page_num,'notes':'User-supplied PDF. Identity, current role, company affiliation, India presence, alumni claim and mailbox ownership are not independently verified.'})
unique={}
for r in out:
 key=(r['companyLinkedin'].split('?')[0].rstrip('/').lower(),r['linkedin'].split('?')[0].rstrip('/').lower())
 if key in unique:unique[key]['emails']=list(dict.fromkeys(unique[key]['emails']+r['emails']))[:4]
 else:unique[key]=r
result={'version':1,'sourceName':source.name,'sourceSha256':hashlib.sha256(source.read_bytes()).hexdigest(),'importedOn':__import__('datetime').date.today().isoformat(),'records':list(unique.values())}
p=args.output;p.write_text(json.dumps(result,ensure_ascii=False,indent=2));p.chmod(0o600)
summary={'pages':len(PdfReader(source).pages),'companyLinksFound':company_urls,'pocLinksFound':poc_urls,'acceptedRecords':len(unique),'companies':len({k[0] for k in unique}),'emailEntries':sum(len(r['emails']) for r in unique.values()),'ambiguousPOCsSkipped':rejected,'pagesImported':sorted({r['page'] for r in unique.values()})}
print(json.dumps(summary,indent=2))
