// A local practice hand, independent of the player's balance.
export type Round = { deck: number[]; player: number[]; dealer: number[]; result: string };
export const rankOf = (card: number) => card % 13 + 1;

export function handTotal(cards: number[]) {
  let total=0, aces=0;
  for (const card of cards) {
    const rank=rankOf(card);
    total+=Math.min(rank,10);
    if (rank===1) aces++;
  }
  return aces && total<=11 ? total+10 : total;
}

export function dealRound(random = Math.random): Round {
  const deck=Array.from({length:52},(_,i)=>i);
  for(let i=deck.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [deck[i],deck[j]]=[deck[j],deck[i]];
  }
  const player=[deck.pop()!,deck.pop()!], dealer=[deck.pop()!,deck.pop()!];
  const natural=handTotal(player)===21, houseNatural=handTotal(dealer)===21;
  const result=natural && houseNatural ? 'Both have blackjack. A tie.' : natural ? 'Blackjack! You win.' : houseNatural ? 'Dealer has blackjack.' : '';
  return { deck, player, dealer, result };
}

export function playCard(round: Round, action: 'hit' | 'stand'): Round {
  if (round.result) return round;
  const deck=[...round.deck], player=[...round.player], dealer=[...round.dealer];
  if (action==='hit') player.push(deck.pop()!);
  const points=handTotal(player);
  if (points>21) return { deck, player, dealer, result:'Over 21. Dealer wins.' };
  if (action==='hit' && points<21) return { deck, player, dealer, result:'' };
  while(handTotal(dealer)<17) dealer.push(deck.pop()!);
  const house=handTotal(dealer);
  const result=house>21 ? 'Dealer busts. You win!' : points===house ? 'Same total. A tie.' : points>house ? 'You win!' : 'Dealer wins.';
  return { deck, player, dealer, result };
}
