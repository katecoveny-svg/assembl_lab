const money=new Intl.NumberFormat('en-NZ',{style:'currency',currency:'NZD'})
export function summary(state,rows){
  let subtotal=0,missing=0
  const lines=rows.map(([key,label,unit,quantity])=>{
    const rate=state.rates[key]
    const priced=Number.isFinite(rate)
    if(priced)subtotal+=quantity*rate
    else if(quantity>0)missing++
    return label+' · '+Number(quantity.toFixed(2))+' '+unit+' · '+(priced?money.format(quantity*rate):'Unpriced')
  })
  const heading=lines.length===missing?'No rates entered':'Priced subtotal '+money.format(subtotal)
  return {lines,total:heading+' excl GST · '+missing+' unpriced'}
}

export function compareOptions(current,saved,measures,tools,download){
  const options=saved?[saved,current]:[current]
  const text=['assembl · Concept options · NZD excl GST','Supply estimates only. Confirm rates and scope before ordering.']
  const keys=Object.keys(current).filter(key=>!['items','rates'].includes(key))
  for(const [i,option] of options.entries()){
    const name=saved&&i===0?'Saved':'Current'
    const {lines,total}=summary(option,measures(option))
    const heading=document.createElement('p')
    heading.textContent=name+' · '+total
    tools.append(heading)
    text.push('',name,total)
    for(const key of keys)text.push(key+' · '+option[key])
    text.push(...lines)
  }
  if(saved){
    const list=document.createElement('dl')
    for(const key of keys){
      if(String(saved[key])===String(current[key]))continue
      const term=document.createElement('dt'),value=document.createElement('dd')
      term.textContent=key.replace(/[A-Z]/g,c=>' '+c.toLowerCase())
      value.textContent=saved[key]+' → '+current[key]
      value.style.margin='2px 0 12px'
      list.append(term,value)
    }
    tools.append(list)
  }
  const button=document.createElement('button')
  button.textContent='Download options'
  button.onclick=()=>download('assembl-options.txt',new Blob([text.join('\n')],{type:'text/plain'}))
  tools.append(button)
}
