import { blocked } from '../pv.mjs'
import { heightAt } from '../roof.mjs'
import { daySteps } from '../sun.mjs'

export function sample(site, {east,north,height,base}) {
  if (![east,north,height].every(Number.isFinite) || height < 0) return null
  const e=site.point.e+east, n=site.point.n+north
  const surface=heightAt(site.dsm,e,n)
  const z=(base==='ground'?heightAt(site.dem,e,n):surface)+height
  if (!Number.isFinite(z+surface)) return null
  return {e,n,z,surface}
}

export function hours(site, p, year, month, day) {
  if (!p || p.z < p.surface-0.01) return null
  const steps=daySteps(year,month,day,site.point.lat,site.point.lon,10)
  return steps.reduce((minutes,s)=>minutes+(blocked(site.dsm,p.e,p.n,p.z,s.vec)?0:s.stepMin),0)/60
}

export function budget(count,rate){
  if(!Number.isInteger(count)||count<1||!Number.isFinite(rate)||rate<0||!Number.isFinite(count*rate)) return null
  return count*rate
}
