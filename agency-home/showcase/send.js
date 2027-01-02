// The last step of an enquiry. When assembl's mail is getting through, it is sent from here and the visitor is told so. When it isn't,
// the dialog stays as it was: a draft for their own email app. Either way nothing they wrote is lost.
const $=id=>document.getElementById(id)
export function sending(){
 const form=$('reply'),draft=$('draft'),body=$('copy-body'),status=$('draft-status'),send=$('send'),other=$('mail-link'),copy=$('copy-draft')
 if(!form)return
 let known=null,direct=false,done=false
 const ask=()=>known??=fetch('/api/enquiries').then(r=>r.ok?r.json():{}).then(r=>{direct=r.direct===true;show()}).catch(()=>{})
 function show(){
  form.hidden=!direct||done;copy.hidden=direct
  other.textContent=direct?'Use my email app instead':'Open email app ↗';other.classList.toggle('quiet',direct);other.parentElement.hidden=done
  body.hidden=done
 }
 // Asked as soon as someone starts, so it is known by the time they get here.
 for(const e of ['focusin','click'])$('ask').addEventListener(e,ask,{once:true})
 $('ask').addEventListener('submit',()=>{if(done){done=false;send.disabled=false;$('draft-title').textContent='Your project brief'}ask();show()})
 form.addEventListener('submit',async event=>{
  event.preventDefault()
  const email=$('reply-email'),name=$('reply-name')
  if(!email.checkValidity()){status.textContent='Add your email address so we can reply.';email.focus();return}
  if(body.value.trim().length<3){status.textContent='Tell us a little about it first.';body.focus();return}
  send.disabled=true;status.textContent='Sending…'
  const about=[...document.querySelectorAll('#ask .chip-btn[aria-pressed=true]')].map(c=>c.textContent.trim()).join(', ')
  let r=null,answer={}
  try{r=await fetch('/api/enquiries',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:name.value,email:email.value,about,message:body.value,website:form.elements.website.value})});answer=await r.json()}catch{}
  if(r?.ok&&answer.kept){
   done=true;show();$('draft-title').textContent='Thank you.';status.textContent='We have your enquiry and will reply to '+email.value.trim()+'.'
   $('ask-text').value='';draft.querySelector('.close').focus();return
  }
  send.disabled=false
  if(answer.error==='email'){status.textContent='That email address doesn’t look right.';email.focus();return}
  if(answer.error==='message'){status.textContent='That’s a bit long to send from here. Please use your email app.'}
  else status.textContent='That didn’t send. Your words are still here: use your email app, or try again in a minute.'
  if(answer.error==='message'){direct=false;show()}
 })
}
