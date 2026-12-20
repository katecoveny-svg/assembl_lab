// Reusable pure calculation and export helpers. Rates are exclusively customer-editable allowances.
export function estimate(items,catalogue,selection,rates,gst=0){
  if(!Number.isFinite(gst)||gst<0||gst>1)throw Error('Invalid tax factor')
  const ids=new Set()
  for(const p of items){
    if(!p.id||ids.has(p.id)||!Number.isFinite(p.quantity)||p.quantity<=0||!catalogue.some(c=>c.id===p.group))throw Error('Invalid quantity or scope')
    ids.add(p.id)
  }
  const rows=catalogue.map(c=>{
    const choice=selection[c.id]??0
    const rate=rates[c.id]?.[choice],baseRate=rates[c.id]?.[0]
    if(!Number.isInteger(choice)||c.options.some((_,i)=>!Number.isFinite(rates[c.id]?.[i])||rates[c.id][i]<0)||!Number.isFinite(rate)||rate<0||!Number.isFinite(baseRate)||baseRate<0||!c.options[choice])throw Error('Invalid selection or rate: '+c.id)
    const parts=items.filter(p=>p.group===c.id)
    if(!parts.length||parts.some(p=>p.unit!==c.unit))throw Error('Missing or inconsistent quantity: '+c.id)
    const quantity=parts.reduce((s,p)=>s+p.quantity,0)
    const round=n=>Math.round((n+Number.EPSILON)*100)/100
    return {...c,choice,selected:c.options[choice],quantity,rate,subtotal:round(quantity*rate),baseline:round(quantity*baseRate),parts}
  })
  const sum=k=>Math.round(rows.reduce((s,r)=>s+r[k],0)*100)/100
  const subtotal=sum('subtotal'),baseline=sum('baseline')
  // Work in integer cents across the GST step and the comparison.
  const cents=Math.round(subtotal*100),original=Math.round(baseline*100)
  const tax=Math.round(cents*gst),total=cents+tax
  return {rows,subtotal,baseline,tax:tax/100,total:total/100,
    deltaWithTax:(total-original-Math.round(original*gst))/100,delta:(cents-original)/100,gst}
}
export const csv=rows=>rows.map(row=>row.map(value=>'"'+String(value??'').replaceAll('"','""')+'"').join(',')).join('\r\n')
