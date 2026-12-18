import type { Person } from "./ledger";

export function Brand() {
  return <span className="brand">
    <svg viewBox="0 0 40 40" width="37" height="37" aria-hidden="true">
      <rect width="33" height="32" x="2" y="5" rx="10" fill="#bcb0ff" transform="rotate(-12 18 20)" />
      <rect width="33" height="33" x="6" y="4" rx="10" fill="#6744e6" />
      <path d="M15.5 11v11a7.3 7.3 0 1 0 7.3-7.3h-2" fill="none" stroke="white" strokeWidth="4.5" strokeLinecap="round" />
      <circle cx="23" cy="22" r="2.2" fill="#ffd88e" />
    </svg>
    BursarBuddy
  </span>;
}

export function Avatar({ name }: { name: Person }) {
  const dana = name === "Dana";
  return <svg viewBox="0 0 40 40" className="avatar" aria-hidden="true">
    <circle cx="20" cy="20" r="20" fill={dana ? "#f9d8ab" : "#bfdeda"} />
    {dana && <path d="M9 16 Q9 4 20 4T31 17L33 29Q20 36 7 29Z" fill="#352840" />}
    <path d="M4 41Q5 29 20 29T36 41" fill={dana ? "#9061cd" : "#327674"} />
    <g fill={dana ? "#c98558" : "#f2b286"}>
      <rect x="16" y="23" width="8" height="10" rx="4" />
      <rect x="9" y="17" width="22" height="6" rx="3" />
      <rect x="11" y="8" width="18" height="21" rx="9" />
    </g>
    {dana ? <path d="M10 19Q7 4 21 6Q32 5 30 18Q23 16 21 11Q19 16 10 19" fill="#352840"/>
      : <path d="M10 18Q5 13 10 10Q10 4 15 6Q19 1 22 5Q29 3 29 9Q35 12 29 18L27 13Q24 15 21 12Q14 15 12 13Z" fill="#713d2e"/>}
    <g fill="#352840"><ellipse cx="16" cy="19" rx="1" ry="1.5"/><ellipse cx="24" cy="19" rx="1" ry="1.5"/></g>
    <path d="M18 24q2 2 4 0" fill="none" stroke="#703730" strokeWidth="1.2" strokeLinecap="round"/>
  </svg>;
}

export function Buddy() {
  return <svg viewBox="0 0 60 56" className="buddy-icon" aria-hidden="true">
    <path d="M30 15V7" stroke="#6349c7" strokeWidth="3"/><circle cx="30" cy="6" r="4" fill="#ffb450"/>
    <rect x="2" y="24" width="56" height="16" rx="7" fill="#a293ff"/>
    <path d="M7 28Q7 11 30 11T53 28V35Q53 50 30 50H22L13 55L14 47Q7 44 7 35Z" fill="#7354e9"/>
    <rect x="13" y="19" width="34" height="23" rx="11.5" fill="#fbfaff"/>
    <g fill="#412793"><rect x="20" y="25" width="4" height="8" rx="2"/><rect x="36" y="25" width="4" height="8" rx="2"/></g>
    <path d="M27 34q3 4 6 0" fill="none" stroke="#412793" strokeWidth="2" strokeLinecap="round"/>
  </svg>;
}

function Window({ x, y, lit = false }: { x: number; y: number; lit?: boolean }) {
  return <g transform={`translate(${x} ${y})`}>
    <rect x="-2" y="-3" width="28" height="38" fill="#382786" />
    <rect width="24" height="33" fill={lit ? "#ffca85" : "#8271ce"}/>
    <path d="M0 1h24v8L0 23Z" fill={lit ? "#ffe4ac" : "#ab96eb"}/>
    <path d="M12 0v33M0 12h24" stroke="#4a348f" strokeWidth="2"/>
    <path d="M-4 34h32" stroke="#e0b8ff" strokeWidth="3"/>
  </g>;
}

function Tree({ x, y, scale }: { x: number; y: number; scale: number }) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`}>
    <path d="M1 0C-40-1-22-31-22-36C-27-61-8-63-9-78C-8-98 14-92 13-71C26-65 18-44 23-39C43-11 19 1 1 0Z" fill="#37277b"/>
    <path d="M1 0C-40-1-22-31-22-36C-27-61-8-63-9-78C-8-91 3-96 7-85Q-3-72 6-53Q0-38 10-20Z" fill="#7662c8"/>
    <path d="M0 25v-88m0 46 15-23M0-33l-14-16" stroke="#241765" strokeWidth="3" fill="none"/>
  </g>;
}

// A self-contained illustration so the overview also works in the offline edition.
export function ApartmentArt() {
  return <svg className="apartment-art" viewBox="0 0 390 260" preserveAspectRatio="xMaxYMax meet" aria-hidden="true">
    <defs>
      <linearGradient id="brick" x2="0" y2="1">
        <stop stopColor="#e4bcfa"/><stop offset="1" stopColor="#9f86db"/>
      </linearGradient>
    </defs>
    <circle cx="290" cy="88" r="69" fill="#fed9ae"/>
    <path d="M253 87h85q-2-13-21-12q-15-24-39-1q-23 0-25 13M21 104h100q-7-14-28-12q-5-16-23-9q-8-16-23 6q-23 3-26 15" fill="#e8d6ff" opacity=".53"/>
    <g fill="#fcebc5">
      {[[90,36],[60,123],[197,19],[355,51],[27,72],[244,26],[158,54],[371,109]].map(([x,y]) =>
        <path key={x} transform={`translate(${x} ${y})`} d="M0-5L1-1L5 0L1 1L0 5L-1 1L-5 0L-1-1Z"/>)}
    </g>
    <path d="M0 226V186H24V162H40V138H78V199H110V131H298V118H328V153H348V126H361V105H390V249H0Z" fill="#9681e2"/>
    <path d="M0 245V213H52V177H112V231H320V167H345V145H390V245Z" fill="#6350b9"/>
    <path d="M318 83h5V42h4v41m-9-31h14" stroke="#342675" strokeWidth="2" fill="none"/>
    <g transform="translate(115 74) skewY(-8)">
      <path d="M0 0H132V200H0Z" fill="url(#brick)"/>
      <path d="M0 8H132V15H0Z" fill="#ad87db"/>
      <path d="M-6 0h138v9H-6Z" fill="#5b409f"/>
      <path d="M-6 0h138" stroke="#ffd8dc" strokeWidth="4"/>
      <path d="M23 0v-23h29V0" fill="#ceb0ef"/><path d="M21-21h34" stroke="#694ca7" strokeWidth="6"/>
      <path d="M54-21l9 7V0h-9Z" fill="#7c63be"/>
      {[27,82,137].map((y, row) => [14,54,94].map((x, col) =>
        row === 2 && col === 1 ? null : <Window key={x + "-" + y} x={x} y={y} lit={[0,2,4,5,6].includes(row*3+col)}/>))}
      <path d="M0 71H132M0 126H132" stroke="#8665bb" strokeWidth="2"/>
      <path d="M0 69H132M0 124H132" stroke="#f3d5ff" strokeWidth="2"/>
      <path d="M49 194v-56q17-16 34 0v56" fill="#42327c"/>
      <path d="M54 190v-50q12-13 24 0v50" fill="#6745ad"/>
      <path d="M58 143q8-8 16 0v14H58Z" fill="#ffdf9b"/>
      <circle cx="73" cy="167" r="2" fill="#ffd49c"/>
      <g fill="#c198d5"><path d="M2 18h10v4H2Zm37 22h10v4H39ZM83 74h12v4H83Zm-45 44h9v3h-9Zm-36 13h11v3H2ZM119 22h12v4h-12Z"/></g>
    </g>
    <g transform="translate(247 55.45) skewY(18)">
      <path d="M0 0h83v184H0" fill="#806ac4"/>
      <path d="M0 0h89v9H0Z" fill="#382672"/><path d="M0 0h89" stroke="#d1a3e8" strokeWidth="4"/>
      {[27,82,137].map((y,i) => [13,49].map(x =>
        <Window key={x + "-" + y} x={x} y={y} lit={(i === 1) === (x === 13)}/>))}
      <path d="M0 70h83M0 125h83" stroke="#523992" strokeWidth="3"/>
      <path d="M5 47h75v17H5ZM5 102h75v17H5Z" fill="#4d3c95" fillOpacity=".45" stroke="#30266f" strokeWidth="2"/>
      {Array.from({ length: 12 }, (_, i) => <path key={i} d={`M${9+i*6} 47v17m0 38v17`} stroke="#352870" strokeWidth="1.3"/>)}
    </g>
    <Tree x={93} y={230} scale={1.2}/><Tree x={354} y={236} scale={1.43}/>
    <path d="M46 260Q52 224 107 236Q143 226 167 249L201 244Q260 213 292 233Q320 221 360 238Q383 227 390 232V260Z" fill="#36257e"/>
    <path d="M152 260l15-13h35l20 13Z" fill="#ae92e2"/>
    <path d="M115 260q-25-28-45-15q-23-19-44 15M255 260q29-28 50-14q30-29 57 14" fill="#463297"/>
  </svg>;
}
