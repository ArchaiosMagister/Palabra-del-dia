import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
for(const path of ['index.html','4eso/index.html']){
 const html=readFileSync(new URL('../'+path,import.meta.url),'utf8');
 const code=html.slice(html.indexOf('  function validLectiveDate('),html.indexOf('  const lectiveKey='));
 const api=vm.runInNewContext('const LECTIVE_YEAR="2026-2027";'+code+';({parseLectiveCalendar,lectiveForecast,lectiveMadridMidnight})');
 test(path+' valida fechas y deduplica, sin devolver campos ajenos',()=>{
  const sample={format:'palabra-del-dia-calendar',version:1,academicYear:'2026-2027',start:'2026-09-01',end:'2027-06-30',generatedAt:'2026-11-29T12:00:00Z',dates:{lat1:['2026-12-02','2026-12-01','2026-12-01'],lat4:[]},students:['secreto']};
  const parsed=JSON.parse(JSON.stringify(api.parseLectiveCalendar(sample)));
  assert.deepEqual(parsed.dates,{lat1:['2026-12-01','2026-12-02'],lat4:[]});
  assert.equal('students' in parsed,false);
  assert.throws(()=>api.parseLectiveCalendar({...sample,academicYear:'2025-2026'}));
  assert.throws(()=>api.parseLectiveCalendar({...sample,dates:{lat1:['2027-02-30'],lat4:[]}}));
  assert.throws(()=>api.parseLectiveCalendar({...sample,dates:{lat1:['2027-07-01'],lat4:[]}}));
 });
 test(path+' calcula necesidades, reserva, exclusiones y primer día deficitario',()=>{
  const dates=['2026-11-25','2026-11-30','2026-12-01','2026-12-02','2026-12-03'];
  const r=JSON.parse(JSON.stringify(api.lectiveForecast(dates,'2026-11-29',3,2,5,'2026-12-02',['2026-12-01'])));
  assert.deepEqual(r,{days:2,need:4,missing:1,reserveMissing:6,surplus:0,firstShort:'2026-12-02',months:{'2026-11':2,'2026-12':2}});
 });
 test(path+' descuenta la explicación de hoy y respeta el cambio horario',()=>{
  const dates=['2026-11-30','2026-12-01'];
  assert.equal(api.lectiveForecast(dates,'2026-11-30',1,1,0,'',[],1).need,1);
  assert.equal(api.lectiveForecast(dates,'2026-11-30',1,1,0,'',[],1).firstShort,null);
  assert.equal(api.lectiveForecast(dates,'2026-11-30',2,2,0,'',[],1).need,3);
  assert.equal(api.lectiveMadridMidnight('2027-03-28'),'2027-03-27T23:00:00.000Z');
  assert.equal(api.lectiveMadridMidnight('2027-03-29'),'2027-03-28T22:00:00.000Z');
 });
}
