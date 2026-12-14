'use client';
// 闭环专题挂在游戏画面上的几样，收在这一个组件里（2026-11-27）：SheetBits.tsx 只用挂它一次，以后这个专题再加东西（报喜的条、回来卡）也加在这里。
// 现在四样：ShowSync 不画东西，在后面把家当报给服务器；LadderStrip 是左上角「下一步」的条；
// BragAsk 是认出喜事以后底栏上方那条「📣 告诉大家？」（整个游戏只在它里面盯一次存档）；BackCard 是服务器说「你不在的时候有人来过」时的那张卡。
// 条和卡的样式（loop.css）也在这里引一次：手机「买房计划」里那张卡用的是同一份。
import BackCard from './BackCard';
import BragAsk from './BragAsk';
import LadderStrip from './LadderStrip';
import ShowSync from './ShowSync';
import './loop.css';

export default function LoopBits() { return <><ShowSync /><LadderStrip /><BragAsk /><BackCard /></>; }
