import assert from 'node:assert/strict'
import { test } from 'node:test'
import { validateCalendarSettings } from '../src/domain/calendarSettings.ts'

function world(daysPerYear = 365) {
  const calendar = name => ({ name, months: [{name:'Снег',days:daysPerYear}],
    weekdayNames:['Первый'],firstWeekday:0,epochWeekday:0,
    era:{systemAnchorYear:0,calendarAnchorYear:0,hasYearZero:true} })
  return {name:'Север',startYear:-100,endYear:100,daysPerYear,
    calendars:[calendar('Основной'),calendar('Древний')]}
}

test('Общая длина года проверяется во всех календарях, включая не открытый в редакторе', () => {
  assert.equal(validateCalendarSettings(world()), null)
  const edited = world(360)
  edited.calendars[1].months[0].days = 365
  assert.match(validateCalendarSettings(edited), /Календарь «Древний».*превышает/u)
  edited.calendars[1].months[0].days = 359
  assert.match(validateCalendarSettings(edited), /Календарь «Древний».*не хватает дней: 1/u)
  edited.calendars[1].months[0].days = 360
  assert.equal(validateCalendarSettings(edited), null)
})

test('Сокращение года не обрезает даты событий и концы периодов', () => {
  const edited = world(360)
  edited.events = [{id:'event',title:'Солнцестояние',year:0,description:'',date:{first:365,last:365}}]
  assert.match(validateCalendarSettings(edited), /Событие «Солнцестояние»/u)
  edited.events[0].date = {first:300,last:300}
  edited.events[0].end = {year:1,date:{first:365,last:365}}
  assert.match(validateCalendarSettings(edited), /Событие «Солнцестояние»/u)
  edited.events[0].end.date = {first:360,last:360}
  assert.equal(validateCalendarSettings(edited), null)
})

test('Даты рождения и смерти персонажей проверяются до сохранения нового года', () => {
  const edited = world(360)
  edited.characters = [{id:'character',name:'Ирис',description:'',birth:{year:0,dayOfYear:365}}]
  assert.match(validateCalendarSettings(edited), /Персонаж «Ирис».*Дата рождения/u)
  edited.characters[0].birth.dayOfYear = 300
  edited.characters[0].death = {year:1,dayOfYear:365}
  assert.match(validateCalendarSettings(edited), /Персонаж «Ирис».*Дата смерти/u)
  edited.characters[0].death.dayOfYear = 360
  assert.equal(validateCalendarSettings(edited), null)
  edited.characters[0].death = {year:0,dayOfYear:299}
  assert.match(validateCalendarSettings(edited), /не раньше даты рождения/u)
})

test('Допустимая смена длины года оставляет абсолютные даты и входные данные неизменными', () => {
  const edited = world(400)
  edited.events = [{id:'event',title:'Солнцестояние',year:0,description:'',date:{first:365,last:365}}]
  edited.characters = [{id:'character',name:'Ирис',description:'',birth:{year:0,dayOfYear:365}}]
  const snapshot = JSON.stringify(edited)
  assert.equal(validateCalendarSettings(edited), null)
  assert.equal(JSON.stringify(edited), snapshot)
})

test('Неполные календари, некорректный год, неделя и эра отклоняются с названием календаря', () => {
  const edited = world()
  edited.daysPerYear = NaN
  assert.match(validateCalendarSettings(edited), /Календарь «Основной».*положительным целым/u)
  edited.daysPerYear = 365
  edited.calendars[1].weekdayNames = []
  assert.match(validateCalendarSettings(edited), /Календарь «Древний».*хотя бы один день недели/u)
  edited.calendars[1].weekdayNames = ['Первый']
  edited.calendars[1].era = {systemAnchorYear:0,calendarAnchorYear:0,hasYearZero:false}
  assert.match(validateCalendarSettings(edited), /Календарь «Древний».*нет года 0/u)
  assert.match(validateCalendarSettings({...world(),calendars:[]}), /хотя бы один календарь/u)
})
