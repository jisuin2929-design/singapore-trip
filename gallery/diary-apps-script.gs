// 싱가포르 사진 다이어리 저장소 - Google Apps Script
// 만드는 법:
// 1) https://script.google.com 에서 [새 프로젝트]
// 2) 원래 코드를 지우고 이 파일 내용을 붙여 넣고 저장(💾)
// 3) [배포] > [새 배포] > 톱니바퀴에서 [웹 앱] 선택
//    실행 사용자: 나 / 액세스 권한: 모든 사용자 > [배포] > 권한 허용
// 4) 나온 웹 앱 URL(.../exec)을 사진 다이어리의 [저장 설정]에 붙여 넣기

const KEY = '3212';           // 편집 비밀번호 (바꾸고 싶으면 여기만 바꾸기)
const CH = 8000;              // 속성 한 칸 크기

function out_(o){return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);}
function load_(pre){
  const p = PropertiesService.getScriptProperties();
  const n = Number(p.getProperty(pre + 'n') || 0); let s = '';
  for (let i = 0; i < n; i++) s += p.getProperty(pre + i) || '';
  return s;
}
function save_(pre, s){
  const p = PropertiesService.getScriptProperties();
  const old = Number(p.getProperty(pre + 'n') || 0), o = {}; let n = 0;
  for (let i = 0; i < s.length; i += CH) o[pre + (n++)] = s.slice(i, i + CH);
  o[pre + 'n'] = String(n); p.setProperties(o);
  for (let i = n; i < old; i++) p.deleteProperty(pre + i);
}
function doGet(){const s = load_('d'); return out_({data: s ? JSON.parse(s) : null});}
function doPost(e){
  const b = JSON.parse(e.postData.contents || '{}');
  if (String(b.key) !== KEY) return out_({error:'key'});
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const prev = load_('d'); if (prev) save_('b', prev);   // 직전 버전 백업
    save_('d', JSON.stringify(b.data || {}));
    return out_({ok:true});
  } finally { lock.releaseLock(); }
}
