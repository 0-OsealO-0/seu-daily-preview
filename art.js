function landscape(){
 const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
 const col=(x,y,h)=>'<g transform="translate('+x+' '+y+')"><path fill="#82b2a1" d="M0 0h8v4H7l1 '+(h-7)+'h2v3H-2v-3h2L1 4H0Z"/><path stroke="#397872" d="M3 5v'+(h-10)+'M5 5v'+(h-10)+'"/></g>'
 const tree=(x,y,s,color)=>'<g transform="translate('+x+' '+y+') scale('+s+')"><path fill="'+color+'" d="M-2 0v-26c-16 4-23-10-14-19-6-12 0-25 7-26 2-21 13-27 16-11 10 2 14 17 11 27 11 16 4 32-14 29L3 0Z"/><path d="M1 0v-68m0 27-11-13m11 3 10-13" fill="none" stroke="#91b9a6" opacity=".45"/></g>'
 return '<svg aria-hidden="true" class="wsArt" viewBox="0 0 540 240" preserveAspectRatio="xMaxYMax meet">'+
 '<circle cx="396" cy="66" r="39" fill="#ffda91"/><g fill="none" stroke="#adcfb7" opacity=".55"><path d="M108 80h110m-60-7h104m176-28h96m-88-6h46M99 115h65m-34 5h80"/><path d="M238 47q5-1 9 4 1-7 9-9m12-11q4 0 7 4 1-4 7-6m-17 25q3 0 6 3 2-5 6-6"/></g>'+
 '<path fill="#46867c" opacity=".65" d="M0 192Q84 174 122 149T258 134Q354 134 422 99T540 79V240H0Z"/><path fill="#31736d" d="M58 211Q156 116 254 154T467 125L540 102V240H58Z"/>'+
 repeat(16,i=>tree(140+i*28,206,.52+(i*11%7)/14,'#285f59'))+
 '<g transform="translate(310 19)"><path d="M0 0v31" stroke="#c1d8bd" stroke-width="1.4"/><path fill="#e8b575" d="M1 1q9-4 19 1v9q-11-5-19-1Z"/><path fill="#91b6a2" d="M-6 27h12v8h-12z"/><path fill="#79a991" stroke="#bad0b2" d="M-48 81Q-48 48-6 34H6Q48 48 48 81Z"/>'+
 repeat(9,i=>'<path fill="none" stroke="#2f716a" d="M'+(i-4)+' 35Q'+(i-4)*11+' 54 '+(i-4)*11+' 80"/>')+
 '<path fill="#214f4e" d="M-50 80H50v33H-50Z"/><path stroke="#abc6ab" stroke-width="4" d="M-51 80H51M-52 87H52"/>'+
 repeat(12,i=>'<path stroke="#91b5a0" stroke-width="4" d="M'+(-46+i*8.3)+' 90v18"/>')+
 '<path fill="#1e514e" d="M-157 130L-54 117H60L157 130v55h-314Z"/><path fill="#689984" d="M-156 132l14-13h284l14 13Z"/>'+
 repeat(17,i=>'<path fill="#8db29b" d="M'+(-148+i*18)+' 140h9v27h-9Z"/>')+
 '<path fill="#184641" d="M-91 122H91v62H-91Z"/><path fill="#abc6a8" d="M-103 122L0 91l103 31v5h-206Z"/><path fill="#346862" d="M-80 119L0 96l80 23Z"/><circle r="6" cy="109" fill="#b6c4a3"/>'+
 repeat(10,i=>col(-86+i*18.2,129,53))+
 '<path fill="none" stroke="#a4bfa4" stroke-width="3" d="M-96 184H96M-102 189H102M-109 194H109"/></g>'+
 tree(166,225,1.02,'#194e47')+tree(132,218,.64,'#194e47')+tree(459,221,1.16,'#194e47')+tree(505,220,1.52,'#143f3d')+
 '<path fill="#164943" d="M0 228q60-23 155-16t189 6q94 2 196-19v41H0Z"/><path d="M116 224h309m-226 6h276m-221 5h84" stroke="#7fafa0" opacity=".5"/></svg>'
}
