// the garden's planting lists, read out of its source without starting its 3D
import {readFileSync} from 'node:fs'
const s=readFileSync(new URL('../../garden/src/beds.js',import.meta.url),'utf8'),take=n=>{const i=s.indexOf('export const '+n+' = ')+('export const '+n+' = ').length;let d=0,j=i;for(;j<s.length;j++){if(s[j]==='{')d++;else if(s[j]==='}'&&!--d)break}return new Function('return '+s.slice(i,j+1))()}
export const KINDS=take('KINDS'),MIXES=take('MIXES')
