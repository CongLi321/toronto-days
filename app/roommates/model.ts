export type Home = 'spadina' | 'scarborough';
export type Habit = 'supper' | 'movies' | 'coffee';
export type Item = 'table' | 'couch';
export type Pick = {home:Home; habit:Habit; furniture:Item|null};
export type Room = {code:string; host:Pick; guest:Pick|null; role:'host'|'guest'|null; saved:boolean; unlocked:boolean; furnishing:Item|null; nextInvite?:string|null};
export const homes = {
  spadina:{name:'Spadina walk-up', short:'Spadina', line:'Dumplings downstairs. A streetcar at your door. A kitchen for exactly two.', alt:'A sunny kitchen above Spadina Avenue, with a red streetcar outside.'},
  scarborough:{name:'Scarborough bungalow', short:'Scarborough', line:'A backyard for summer dinners. Room to stretch out. A longer ride downtown.', alt:'An open living room looking out over a leafy Scarborough backyard.'}
};
export const habits = {
  supper:{name:'Sunday supper', line:'I cook enough for everyone.'},
  movies:{name:'Movie nights', line:'I bring the projector.'},
  coffee:{name:'Morning coffee', line:'I put the kettle on first.'}
};
export const items = {table:'Kitchen table', couch:'Movie-night couch'};
export const art = (home:Home)=>'/promo/roommates/'+home+'.webp';
export const inviteUrl = (code:string)=>location.origin+'/roommates?join='+encodeURIComponent(code);
export function cardTitle(r:Room) {
  if (r.furnishing) return r.furnishing==='table'?'Dinner at ours.':'Save me a seat.';
  if (!r.guest) return r.host.home==='spadina'?'Above the dumpling shop.':'A little more room.';
  if (r.host.home!==r.guest.home) return 'Streetcar or backyard?';
  return r.host.home==='spadina'?'Two keys to Spadina.':'Meet us in Scarborough.';
}
export function cardStory(r:Room) {
  if (!r.guest) return habits[r.host.habit].line+' Which set of keys would you take?';
  if (r.furnishing) return r.host.furniture===r.guest.furniture?'You both picked the '+items[r.furnishing].toLowerCase()+'.':'A split vote! The guest chose the '+items[r.furnishing].toLowerCase()+'.';
  if (r.host.home!==r.guest.home) return 'One of you wants dumplings downstairs. The other wants a backyard. Whose side are you on?';
  return r.host.habit===r.guest.habit?'Same neighbourhood, same ritual. You already have a standing plan.':'You picked the same neighbourhood. Now bring both of your house rituals.';
}
export async function requestRoom(action:string, fields:Record<string,unknown>={},token?:string|null) {
  const url=process.env.NODE_ENV==='development'?'/roommate-api':'/ws?roommates=1';
  const response=await fetch(url,{method:'POST',credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(10000),
    headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...fields,...(token&&{token})})});
  const data=await response.json().catch(()=>({error:'The room could not be reached. Please try again.'}));
  if(!response.ok || data.error || (!('room' in data) && !('rooms' in data))) throw new Error(data.error || 'The room is temporarily unavailable.');
  return data as {room?:Room|null;rooms?:Room[]};
}
