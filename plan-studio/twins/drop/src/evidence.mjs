// Confidence describes the available evidence, never a computed probability.
export function evidence(source){
  const tag=String(source??'').trim().toLowerCase()
  if(/^(proposed|generated)/.test(tag))return ['Proposal','Added for the design. Keep separate from measured work.']
  if(/^(assumed|ai|inferred|estimated)/.test(tag))return ['Needs evidence','Check the source sheet or ask for a measurement.']
  if(/^(scaled|traced|raster)/.test(tag))return ['Derived','Compare the geometry with a dimension on the drawing.']
  if(/^(written|survey|dimensioned)/.test(tag))return ['Direct source','Confirm the sheet revision and location before relying on it.']
  return ['Unclassified','Confirm what this label means with the author.']
}
export function collect(root){
  const items=[]
  root.traverse(o=>{
    const d=o.userData??{}
    if(!d.ifcClass&&!d.semantic_id&&!(d.kind&&d.source))return
    const source=typeof d.source==='string'?d.source:'Unlabelled'
    const [group,help]=evidence(source)
    const id=items.length+1
    items.push({object:o,id,source,group,help,kind:d.ifcClass||d.kind||'Element',
      name:String(d.name||o.name||d.semantic_id||'Element '+id),decision:'Open',note:''})
  })
  return items
}
export function compare(known,model){
  if(![known,model].every(n=>Number.isFinite(n)&&n>0))return null
  return {known,model,difference:model-known,ratio:known/model}
}
export function report(rows,scale){
  return {scope:'Local review of labelled objects. No model changes or sign-off.',scale,
    rows:rows.map(({id,source,group,kind,decision,note})=>({id,source,group,kind,decision,note}))}
}
