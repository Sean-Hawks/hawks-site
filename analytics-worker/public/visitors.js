import { pageInfo } from './report.js';
import { pageCatalog } from './page-catalog.js';

const el = id => document.getElementById(id);
const date = delta => new Date(Date.now() + 28800000 + delta * 86400000).toISOString().slice(0,10);
const regions = new Intl.DisplayNames('zh-TW', {type:'region'});
const dates = new Intl.DateTimeFormat('zh-TW', {
  timeZone:'Asia/Taipei', dateStyle:'long', timeStyle:'short',
});
const taiwan = {
  'Taipei':'台北市','New Taipei':'新北市','Taoyuan':'桃園市','Taichung':'台中市','Tainan':'台南市',
  'Kaohsiung':'高雄市','Hsinchu':'新竹市','Chiayi':'嘉義市','Keelung':'基隆市','Yilan':'宜蘭縣',
  'Miaoli':'苗栗縣','Changhua':'彰化縣','Nantou':'南投縣','Yunlin':'雲林縣','Pingtung':'屏東縣',
  'Taitung':'台東縣','Hualien':'花蓮縣','Penghu':'澎湖縣','Kinmen':'金門縣','Lienchiang':'連江縣',
  'Yingge':'鶯歌區','Neihu':'內湖區','Fengshan':'鳳山區','Fengyuan':'豐原區','Zhongli':'中壢區',
  'Banqiao':'板橋區','Xindian':'新店區','Xinzhuang':'新莊區','Sanchong':'三重區','Zhonghe':'中和區',
  'Yonghe':'永和區','Danshui':'淡水區','Tamsui':'淡水區','Xizhi':'汐止區','Linkou':'林口區',
  'Chiayi County':'嘉義縣','Hsinchu County':'新竹縣',
};
function place(row) {
  const translate = name => row.country === 'TW' ? taiwan[name] || taiwan[name.replace(/ (City|County|District)$/,'')] || name : name;
  const country = /^[A-Z]{2}$/.test(row.country) ? regions.of(row.country) : '';
  return [...new Set([country,translate(row.region),translate(row.city)].filter(Boolean))].join(' ') || '未知';
}
function duration(s) {
  if (!s) return '未滿 1 秒或未回報';
  return [s>=3600 ? Math.floor(s/3600)+' 時':'',s>=60 ? Math.floor(s/60)%60+' 分':'',s%60+' 秒'].filter(Boolean).join(' ');
}
function node(tag, text, className) {
  const item = document.createElement(tag);
  if (text !== undefined) item.textContent = text;
  if (className) item.className = className;
  return item;
}
function historyItem(view) {
  const info = pageInfo(view.path.replace(/\/*$/,'/'),pageCatalog);
  const li = node('li');
  const title = node(info.href ? 'a':'span',info.title);
  if (info.href) { title.href=info.href; title.target='_blank'; title.rel='noopener noreferrer'; }
  const source = view.source === 'hawks.tw' ? '站內換頁' : view.source || '直接／未知';
  li.append(node('time',dates.format(view.opened)),title,node('span',source),
    node('span',duration(view.seconds)),node('span',view.depth+'%'));
  return li;
}

export function setupVisitors(api, renderTrend) {
  const from = el('visitor-from'), to = el('visitor-to'), filter = el('visitor-filter'), sort = el('visitor-sort');
  const body = el('visitor-rows'), status = el('visitor-status');
  let sequence = 0, offset = 0, applied, expanded;
  function clear() {
    sequence++;
    expanded=null;
    body.replaceChildren();
    el('visitor-count').textContent = status.textContent = el('visitor-page').textContent = '';
    el('visitor-table').hidden = el('visitor-paging').hidden = true;
  }
  function switchView(show) {
    document.body.classList.toggle('visitor-mode',show);
    el('visitors').hidden = !show;
    el('summary').hidden = show;
    el('show-visitors').setAttribute('aria-pressed',String(show));
    el('show-summary').setAttribute('aria-pressed',String(!show));
  }
  function toggle(row, button, visitor) {
    const close = expanded?.button === button;
    if (expanded) {
      expanded.button.setAttribute('aria-expanded','false');
      expanded.detail.remove();
      expanded=null;
    }
    if (close) return;
    const detail = node('tr',undefined,'visit-detail'), cell = node('td');
    cell.colSpan=6;
    button.setAttribute('aria-expanded','true');
    expanded={button,detail};
    const list=node('ol'), note=node('p'), more=node('button','更多紀錄','secondary');
    const heading = node('strong',`訪客 #${visitor.visitor.slice(0,8)} · ${visitor.views} 次瀏覽 · 前景停留 ${duration(visitor.duration)}`);
    cell.append(heading,node('p','依時間從早到晚排列，依序顯示頁面、來源、前景停留與最大捲動深度。','hint'),list,note,more);
    detail.append(cell);
    row.after(detail);
    async function loadHistory() {
      more.hidden=true;
      note.textContent='正在讀取閱讀路徑…';
      try {
        const data=await api('/api/visitors?'+new URLSearchParams({...applied,visitor:visitor.visitor,offset:list.children.length}));
        if (!detail.isConnected) return;
        for (const view of data.rows) list.append(historyItem(view));
        more.hidden=!data.more;
        note.textContent=list.children.length ? '' : '找不到這段期間的紀錄。';
      } catch (error) { note.textContent=error.message; more.hidden=false; }
    }
    more.onclick=loadHistory;
    loadHistory();
  }
  function addRow(v) {
    const row=node('tr',undefined,'visit-row');
    const button=node('button',v.views);
    button.setAttribute('aria-label',`訪客 ${v.visitor.slice(0,8)}，共 ${v.views} 次瀏覽，展開閱讀路徑`);
    button.setAttribute('aria-expanded','false');
    const first=node('td');
    first.append(button);
    row.append(first,node('td',v.days),node('td',place(v)),node('td',[v.device,v.browser,v.os].join('，')),
      node('td',dates.format(v.first_seen)),node('td',dates.format(v.last_seen)));
    row.onclick=()=>toggle(row,button,v);
    body.append(row);
  }
  async function load(start=0) {
    clear();
    const request=sequence;
    offset=start;
    if (!start) applied={from:from.value,to:to.value,filter:filter.value,sort:sort.value};
    status.textContent='正在讀取訪客明細…';
    try {
      const data = await api('/api/visitors?'+new URLSearchParams({...applied,offset}));
      if (request!==sequence) return;
      from.min=to.min=data.oldest;
      from.max=to.max=data.today;
      from.value=data.from;
      to.value=data.to;
      el('visitor-count').textContent=`${data.total.toLocaleString()} 位訪客 · ${data.views.toLocaleString()} 次瀏覽`;
      status.textContent=data.rows.length ? '' : '這段期間沒有符合條件的訪客。明細從功能上線、訪客同意後才開始累積。';
      el('visitor-table').hidden=!data.rows.length;
      for (const v of data.rows) addRow(v);
      el('visitor-paging').hidden=data.total<=50;
      el('visitor-prev').disabled=!offset;
      el('visitor-next').disabled=offset+50>=data.total;
      el('visitor-page').textContent=`${offset+1} – ${offset+data.rows.length} / ${data.total}`;
    } catch (error) { if (sequence===request) status.textContent=error.message; }
  }
  function recent(days) {
    from.value=date(1-days); to.value=date(0);
    load();
  }
  el('show-visitors').onclick=()=>{switchView(true); if (from.value) load(); else recent(7);};
  el('show-summary').onclick=()=>{clear();switchView(false);renderTrend();};
  el('visitor-options').onsubmit=e=>{e.preventDefault();load();};
  filter.onchange=sort.onchange=()=>load();
  for (const button of document.querySelectorAll('[data-period]')) button.onclick=()=>recent(Number(button.dataset.period));
  el('visitor-prev').onclick=()=>load(Math.max(0,offset-50));
  el('visitor-next').onclick=()=>load(offset+50);
  return ()=>{clear(); switchView(false); el('visitor-options').reset(); applied=null;};
}
