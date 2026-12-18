// Devon NZ specifications. Whole millimetres, one optional setting for six.
// Only the IDs travel in design links. This module never sets prices or scene geometry.
export const products=Object.freeze([
 Object.freeze({
  id:'rakau1600',brand:'Devon',model:'Rakau Dining Table 1600',qty:1,
  finish:'Fine sanded teak',dimensions:'1600 L × 1000 W × 750 H mm',
  url:'https://devon.co.nz/product/rakau-dining-table-1600mm/'
 }),
 Object.freeze({
  id:'d01',brand:'Devon',model:'D01 Dining Chair',qty:6,
  finish:'Teak · Integral Stripe sling',dimensions:'549 W × 525 D × 869 H mm',
  url:'https://devon.co.nz/product/d01-chair/'
 })
])

function node(tag,text,css){
 const el=document.createElement(tag)
 if(text)el.textContent=text
 if(css)el.style.cssText=css
 return el
}
function link(title,url){
 const a=node('a',title+' ↗','display:inline-flex;align-items:center;min-height:40px;color:inherit;text-underline-offset:3px;font-size:14px')
 a.href=url
 a.target='_blank'
 a.rel='noopener noreferrer'
 return a
}

export function shortlist(host,onChange=()=>{}){
 const panel=node('fieldset','','min-width:0;margin:16px 0 4px;padding:0;border:0;break-inside:avoid')
 panel.className='nz-furniture'
 panel.append(node('legend','Outdoor dining for six','font-size:17px;font-weight:550;padding:0 0 5px'),
  node('small','Select Devon pieces to request a separate price. The 3D furniture is illustrative. These products are outside the estimate.'))
 const rows=products.map(product=>{
  const {model,qty,id,finish,dimensions,url}=product
  const check=node('input','','width:18px;height:18px;flex:none;margin:0;accent-color:#20352a;cursor:pointer')
  check.type='checkbox'
  check.value=id
  check.autocomplete='off'
  const row=node('div','','border-top:1px solid #20352a35;margin-top:10px')
  const label=node('label','','display:flex;gap:9px;align-items:center;font-size:15px;min-height:44px;cursor:pointer')
  label.append(check,node('span',qty+' × '+model))
  const details=node('div','','padding-left:27px')
  const source=link('View at Devon',url)
  source.setAttribute('aria-label','View '+model+' at Devon in a new tab')
  details.append(node('small',finish),node('small',dimensions),source)
  row.append(label,details)
  panel.append(row)
  check.addEventListener('change',()=>onChange(getCodes()))
  return {product,check}
 })
 panel.append(link('Find a Devon stockist','https://devon.co.nz/stockists/'))
 host.replaceChildren(panel)
 function selected(){
  return rows.filter(({check})=>check.checked).map(({product})=>product)
 }
 function getCodes(){return selected().map(p=>p.id).join(',')}
 function restore(codes){
  const ids=new Set(typeof codes==='string'&&codes.length<=80?codes.split(','):[])
  for(const {product,check} of rows)check.checked=ids.has(product.id)
 }
 function lines(){
  const list=selected()
  if(!list.length)return []
  return [
   'Outdoor furniture · please price separately from the concept estimate',
   ...list.flatMap(p=>[p.qty+' × '+p.brand+' '+p.model+' · '+p.finish+' · '+p.dimensions,p.url]),
   'Please check availability, quantities, table and chair clearance, delivery and lead time.'
  ]
 }
 return {getCodes,restore,clear:()=>restore(''),lines}
}
