// Only the incoming URL fragment contains a room credential. Keep it out
// of HTTP requests, saved preferences, replay frames and connection reports.
export function readInvite(hash){
  const m=/^#invite=([A-HJ-NP-Z2-9]{6})\.([A-HJ-NP-Z2-9]{24})$/.exec(hash);
  return m?{code:m[1],invite:m[2]}:null;
}
export function inviteURL(t,origin){
  const hash='#invite='+t.code+'.'+t.invite;
  return readInvite(hash)?origin+'/'+hash:'';
}
export function inviteControl(url){
  const row=document.createElement('div'),button=document.createElement('button'),tip=document.createElement('small');
  row.className='dt-invite';button.type='button';button.textContent='Copy invite link';
  const local=['127.0.0.1','localhost','[::1]'].includes(location.hostname);
  tip.textContent=local?'Same computer only':'Anyone with the link can join';
  tip.setAttribute('aria-live','polite');row.append(button,tip);
  button.onclick=async()=>{
    try{
      await navigator.clipboard.writeText(url);
      tip.textContent=local?'Copied · Open in another tab':'Invite link copied';
    }catch{
      // Some browsers deny clipboard access. Allow ordinary Cmd/Ctrl+C.
      let field=row.querySelector('input');
      if(!field){
        field=document.createElement('input');field.readOnly=true;
        field.setAttribute('aria-label','Invite link');field.value=url;row.append(field);
      }
      tip.textContent='Copy the selected link';
      field.focus();field.select();
    }
  };
  return row;
}
