"""把两个独立课程编入同一地址下的书院。仅使用标准库。"""
from pathlib import Path
import re,zipfile
here=Path(__file__).resolve().parent
root=here.parent
ai=(root/'人工智能导论.html').read_text()
xsx=(root/'新思想.html').read_text()
home=(here/'书院首页.html').read_text()
home=home.replace('/* 账号模块 */',(here/'账号.js').read_text())
ai=ai.replace('localStorage.getItem(key)','studyAccount.read(key)').replace('localStorage.setItem(key,','studyAccount.save(key,')
xsx=xsx.replace('localStorage.getItem(STORAGE_KEY)','studyAccount.read(STORAGE_KEY)').replace('localStorage.setItem(STORAGE_KEY,','studyAccount.save(STORAGE_KEY,')
assert xsx.count('{ ch:')==181 and ai.count('"id":')==178
def template(name,source,extra):
    style=source.split('<style>',1)[1].split('</style>',1)[0]
    body=source.split('<body>',1)[1].split('</body>',1)[0]
    return f'<template id="{name}"><style>{style}\n{extra}</style>{body}</template>'
# 课程更新时，书院入口和配色由这里统一添加，独立版本保持原样。
ink=ai.split('<body>')[1].split('<header>')[0]
home=home.replace('<!-- 墨色纹理 -->',ink)
ai=ai.replace('<nav></nav>','<a class="library" href="#home">← 书院</a><nav></nav>')
ai=ai.replace('function save(){','''try{
 const pref=JSON.parse(localStorage.getItem('zhiyu-library'))
 if(pref)db.dark=pref.dark
}catch{}
function save(){''').replace('db.dark=!db.dark;save();nav(view)',"db.dark=!db.dark;save();nav(view);try{localStorage.setItem('zhiyu-library',JSON.stringify({dark:db.dark}))}catch{}")
ai_style="""
.library{flex:none;color:var(--accent);text-decoration:none;font-weight:600}
.wrap{gap:26px}
@media(max-width:980px){.wrap{gap:12px}nav{gap:10px}}
@media(max-width:850px){nav .i{display:none}}
@media(max-width:740px){.wrap{gap:6px}.wrap .end{gap:6px}.search{font-size:0;gap:0;padding:10px}.library{font-size:14px;margin-left:6px}}
"""
xsx=xsx.replace('个人学习图书馆','新思想').replace('<div class="nav-search">','<button class="library" onclick="toLibrary()">← 书院</button><div class="nav-search">')
xsx=xsx.replace('    function handleBackFromQuiz()', '''    function toLibrary() {
      if(session.active && session.mode==='exam' && !session.examSubmitted){
        openModal("返回书院？","当前模拟考试尚未交卷，返回将放弃本场考试。",()=>location.hash='home');
      }else location.hash='home';
    }
    function handleBackFromQuiz()''')
xsx=xsx.replace('    loadStore();','''    loadStore();
    try{
      const pref=JSON.parse(localStorage.getItem('zhiyu-library'));
      if(pref){store.settings.dark=pref.dark;applyTheme()}
    }catch{}''').replace('store.settings.dark = !store.settings.dark;', '''store.settings.dark = !store.settings.dark;
      try{localStorage.setItem('zhiyu-library',JSON.stringify({dark:store.settings.dark}))}catch{}''')
xsx_style="""
:root{--bg-page:#f5f2e9;--bg-card:#fcfaf3;--bg-subtle:#f1ede2;--text-primary:#253630;--text-secondary:#615f53;--text-muted:#757367;--border-color:#ddd8ca;--primary:#984334;--primary-hover:#843124;--primary-soft:#9d3e2d10;--primary-border:#9d3e2d44;--radius-sm:4px;--radius-md:5px;--radius-lg:6px}
[data-theme=dark]{--bg-page:#17211e;--bg-card:#202e29;--text-primary:#f4efdc;--primary:#bb6554;--bg-subtle:#293b35;--border-color:#43504a}
.library{flex:none;color:var(--text-primary);font-size:14px;font-weight:600}
.brand,.section-title,.mode-name,.hero-title h1,.q-stem{font-family:"Songti SC","STSong",SimSun,serif;font-weight:900}
.hero-title h1{font:700 33px "Kaiti SC",KaiTi,"Songti SC",serif;letter-spacing:3px}
.hero-card{background:linear-gradient(110deg,#723a30,#924636 65%,#733a2f);box-shadow:none}
.brand-icon{background:#993e2e;box-shadow:none;border-radius:4px}
.filters,.filters select,.filters button,.shelf button,.mini-pill,.stat-item,.hero-reset-btn,.nav-search input,.option-item{border-radius:5px}
.book{font-family:"Kaiti SC",KaiTi,serif}
@media(max-width:600px){.nav-inner{gap:7px;padding:0 10px}.nav-search{min-width:0}.hero-title h1{font-size:23px}.nav-search input{font-size:12px}}
"""
home=home.replace('<!-- 课程模板 -->',template('ai',ai,ai_style)+template('xsx',xsx,xsx_style))
(root/'index.html').write_text('\n'.join(line.rstrip() for line in home.split('\n')))
with zipfile.ZipFile(root/'知屿书院发布包.zip','w',zipfile.ZIP_DEFLATED) as z:
    z.write(root/'index.html','index.html')
