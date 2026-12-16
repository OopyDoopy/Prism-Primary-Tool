/* Browser-local settings. Versioned cookie fields use stable element IDs. */
(() => {
  'use strict';
  const key='prism_settings_v2';
  const status=document.getElementById('settingsStatus');
  const controls=[...document.querySelectorAll('input[id],select[id]')].filter(el=>el.id!=='exrSelect');
  const pairedRange=id=>id.endsWith('N')&&ALL_PAIRS.includes(id.slice(0,-1))?id.slice(0,-1):null;
  let savedImage='', timer=null;
  const fail=message=>{status.textContent=message;status.className='warn';};
  function decode(value){const bytes=Uint8Array.from(atob(value),c=>c.charCodeAt(0));return JSON.parse(new TextDecoder().decode(bytes));}
  function encode(value){const bytes=new TextEncoder().encode(JSON.stringify(value));return btoa(Array.from(bytes,b=>String.fromCharCode(b)).join(''));}
  function read(){
    try {
      const entry=document.cookie.split('; ').find(c=>c.startsWith(key+'='));
      if(!entry)return null;
      const result=decode(entry.slice(key.length+1));
      return result && result.version===2 && result.controls && typeof result.controls==='object'?result:null;
    } catch(e) {fail('Saved settings could not be read; using defaults.');return null;}
  }
  function restore(){
    const state=read();if(!state)return;
    if(state.controls.authorMode==='xy')state.controls.authorMode='uv';
    const legacyGamut=/^(?:output|post)-(bt709|p3|bt2020)$/.exec(state.controls.prismGamut);
    if(legacyGamut)state.controls.prismGamut=legacyGamut[1];
    savedImage=typeof state.image==='string'?state.image:'';
    window.prismSavedImage=savedImage;
    // A saved profile takes precedence over the active primary fields in older cookies.
    const restoreControls=controls.filter(el=>!loadedPrimarySlots||
      !primaryControlIds.has(pairedRange(el.id)??el.id));
    // Restore selectors and checkboxes first so dynamic range limits are correct.
    for(const el of restoreControls.filter(el=>el.tagName==='SELECT'||el.type==='checkbox')){
      const v=state.controls[el.id];
      if(el.type==='checkbox'){if(typeof v==='boolean')el.checked=v;}
      else if(typeof v==='string' && [...el.options].some(o=>o.value===v))el.value=v;
    }
    updateReachLimits();
    for(const el of restoreControls.filter(el=>el.tagName==='INPUT' && el.type!=='checkbox')){
      let v=state.controls[el.id];
      const range=pairedRange(el.id);
      if(v===undefined&&range&&typeof state.controls[range]==='string')v=document.getElementById(range).value;
      if(typeof v!=='string'||v.trim()===''||!Number.isFinite(Number(v)))continue;
      if(el.type==='number' && ((el.min!=='' && Number(v)<Number(el.min))||(el.max!=='' && Number(v)>Number(el.max))))continue;
      el.value=v;
    }
    const tabs=['oklab','gamut3d','sweep','tone','diagnostics'];
    setInspectorTab(tabs.includes(state.inspectorTab)?state.inspectorTab:'oklab');
    markAuthorCustom();updateAll();
  }
  function save(){
    timer=null;
    try {
      const values={};
      for(const el of controls){
        if(pairedRange(el.id))continue;
        if(el.type==='checkbox') values[el.id]=el.checked;
        else if(el.tagName==='SELECT'||(el.value!=='' && Number.isFinite(Number(el.value)))) values[el.id]=el.value;
      }
      const select=document.getElementById('exrSelect');
      if(select.dataset.loaded==='true')savedImage=select.value;
      const inspectorTab=typeof getInspectorTab==='function'?getInspectorTab():'oklab';
      const value=encode({version:2,controls:values,image:savedImage,inspectorTab});
      if(value.length>3800)throw Error('Settings exceed the browser cookie size limit.');
      document.cookie=key+'='+value+'; Max-Age=31536000; Path=/; SameSite=Lax';
      if(!document.cookie.split('; ').some(c=>c.startsWith(key+'='+value)))throw Error('Cookies are blocked.');
      status.textContent='Settings saved in this browser.';status.className='muted';
    } catch(e){fail('Settings could not be saved: '+e.message);}
  }
  function schedule(){clearTimeout(timer);timer=setTimeout(save,250);}
  restore();
  document.addEventListener('input',event=>{if(event.target.matches('input[id],select[id]'))schedule();});
  document.addEventListener('change',event=>{if(event.target.matches('input[id],select[id]'))schedule();});
  // Presets and group resets update controls programmatically.
  document.addEventListener('click',event=>{if(event.target.closest('button[data-gamut],button.resetPrimary,#attenLow,#attenMedium,#attenHigh,.huePill,.slotBtn,#clonePrimarySlot,#resetAuthor,#resetGrade,#curveRecommended,#presetAgxLike,#resetAll,#flightAbneyNeutral,#flightFilmic,#flightWarmFire,#flightBluePurple,#flightNeon,#flightCoolCinema,#applyImportMatrix,#clearImportMatrix,button.resetSlider,.tabBtn'))schedule();});
  window.addEventListener('pagehide',()=>{if(timer){clearTimeout(timer);save();}});
})();
