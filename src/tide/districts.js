// Outer districts. Local coordinates run from the inner corner of each lot
// toward the two boundary streets. Every opening and prop has one footprint.
const streets={
  town:['Fire Hall','Fish Market','Radio Post','Grand Hotel'],
  pier:['Port Rescue','Cold Store','Signal House','Ferry Hall'],
  blackwater:['Boiler House','Workshop','Grid Control','Water Lab']
};
// Per building: inner setbacks, footprint, stair position and ascent.
// Street lanes, gate approaches and the ramp mouths stay clear of each lot.
const parcels={
  town:[
    [30,29.5,16,17,11.6,1],
    [29.5,31,17,15.5,6.9,-1],
    [31.5,29,14.8,17.5,1.1,1],
    [29,30.5,17.6,15.6,13.7,-1]
  ],
  pier:[
    [29.6,29,16.8,17.5,2.15,-1],
    [29,30.5,17.7,16,11.35,1],
    [30.5,29.5,15.8,16.7,6.2,-1],
    [29.2,31,17.6,15.6,2.07,1]
  ],
  blackwater:[
    [30.5,29,15.8,17.5,9.3,-1],
    [30,30,16.45,16.4,1.3,1],
    [29.5,29.5,16.5,17.35,10.35,-1],
    [29,29,17,16.95,5.05,1]
  ]
};
export function addDistricts(id,layout){
  const names=streets[id];
  if(!names)return;
  streetscape(id,layout);
  const order={town:[0,1,2,3],pier:[3,2,1,0],blackwater:[1,3,0,2]}[id];
  for(const [lot,style] of order.entries()){
    const [u,v,w,d,left,sign]=parcels[id][style];
    const sx=lot%2?1:-1,sz=lot<2?-1:1;
    const at=(x,z)=>({x:sx*(u+x),z:sz*(v+z)});
    function rect(a,b,c,e){
      const p=at(a,c),q=at(b,e);
      return {x0:Math.min(p.x,q.x),x1:Math.max(p.x,q.x),z0:Math.min(p.z,q.z),z1:Math.max(p.z,q.z)};
    }
    const near=(d-6.6)/2,far=near+6.6,right=left+2.8;
    const stair={...rect(left,right,near,far),dir:sz*sign};
    const h={...rect(0,w,0,d),outer:true,name:names[style],style,stair,doors:[],windows:[],passages:[],pieces:[],sx,sz};
    layout.houses.push(h);
    function block(kind,a,b,c,e,height=3.8,bottom=0){
      const piece={...at((a+b)/2,(c+e)/2),...rect(a,b,c,e),w:b-a,d:e-c,h:height,bottom,kind,outer:true};
      layout.blocks.push(piece);h.pieces.push(piece);
      return piece;
    }
    // All doorways use 3.2 m headroom, including boarded approaches.
    // Upper passages between rooms have no street-side vault prompt.
    function run(vertical,axis,start,end,holes,floor=0,side=0,windows=false){
      const t=side ? .18 : .12;
      const wall=(kind,a,b,height=3.8,base=floor)=>vertical?
        block(kind,axis-t,axis+t,a,b,height,base):block(kind,a,b,axis-t,axis+t,height,base);
      let cursor=start;
      for(const [mid,width,board=false] of holes){
        const a=mid-width/2,b=mid+width/2;
        wall(side?'wall':'partition',cursor,a);
        const normal=side||1;
        const pos=vertical?at(axis,mid):at(mid,axis);
        const gap={...pos,width,dx:vertical?normal*sx:0,dz:vertical?0:normal*sz,board,floor,front:side===-1};
        if(windows){
          wall('sill',a,b,.83);wall('lintel',a,b,.56,7.04);
          h.windows.push(gap);
        }else{
          wall(side?'lintel':'transom',a,b,.6,floor+3.2);
          if(board)wall('barricade',a,b,1.18);
          (side?h.doors:h.passages).push(gap);
        }
        cursor=b;
      }
      wall(side?'wall':'partition',cursor,end);
    }
    function side(vertical,normal,doors,windows){
      const axis=normal<0 ? .18 : (vertical?w:d)-.18;
      const start=vertical?0:.36,end=vertical?d:w-.36;
      run(vertical,axis,start,end,doors,0,normal);
      run(vertical,axis,start,end,windows,3.8,normal,true);
    }
    for(const [a,b] of [[left-.23,left],[right,right+.23]]){
      block('stairwall',a,b,near,far);
      block('stairrail',a,b,near,far,1.04,3.8);
    }
    const north=[near-.18,near],south=[far,far+.18];
    block('stairwall',left,right,...(sign>0?south:north));
    block('stairrail',left,right,...(sign>0?north:south),1.04,3.8);
    const counter=(x,z,breadth,depth,floor=0,prop='bench',height=1.08)=>{
      block('furniture',x-breadth/2,x+breadth/2,z-depth/2,z+depth/2,height,floor).prop=prop;
    };
    const cache=(x,z,floor=0)=>{
      layout.stations.push({...at(x,z),id:'ammo',cost:80,...(floor?{floor}:{})});
    };
    const find=(x,z,name)=>{
      layout.surfaceFind={...at(x,z),floor:3.8,building:h.name,name};
    };
    if(id==='pier'){
      if(style===0){
        // Boat shed. The central slip splits the rescue garage, with a
        // separate locker bay and a narrow gallery overlooking the apron.
        side(false,-1,[[8.25,4.32],[13.46,3.21,true]],[[3.9,3.16],[11.78,3.65]]);
        side(false,1,[[4.15,3.55]],[[7.4,3.23],[13.3,3.21]]);
        side(true,-1,[],[[2.84,2.85],[14.55,3.01]]);
        side(true,1,[[11.38,3.18]],[[8.05,3.45]]);
        run(true,11.47,.36,11.83,[[7.94,2.66]]);
        counter(8.16,7.41,2.09,6.18,0,'lifeboat',1.53);
        counter(14.95,5.48,1.12,3.32,0,'rack');
        cache(13.9,13.94);
        run(true,9.22,.36,d-.36,[[4.09,2.64],[13.72,2.46]],3.8);
        counter(13.29,9.43,3.43,1.2,3.8,'chart');
      }else if(style===1){
        // Two insulated freezer rows, a receiving corridor and an office
        // reached by cutting across the loading dock upstairs.
        side(false,-1,[],[[4.01,3.17],[13.48,3.39]]);
        side(false,1,[[6.41,4.44]],[[7.4,3.17],[13.69,3.27]]);
        side(true,-1,[[4.25,3.14],[12.12,3.28]],[[3.12,2.88],[12.73,3.18]]);
        side(true,1,[[8.11,3.27]],[[3.58,2.9]]);
        for(const x of [3.11,8.44])counter(x,8.1,1.54,5.21,0,'cooler',2.68);
        run(false,11.9,9.31,w-.36,[[12.36,2.39]]);
        cache(15.4,13.55);
        run(true,6.19,.36,10.77,[[5.94,2.43]],3.8);
        run(false,10.65,.36,6.07,[],3.8);
        counter(2.32,6.03,1.19,3.69,3.8,'rack');
      }else if(style===2){
        // The watch office wraps around the central stair. Its radio
        // recording is in a booth with a window over the east quay.
        side(false,-1,[[3.12,3.54]],[[3.14,3.06],[12.03,3.91]]);
        side(false,1,[[12.06,3.18]],[[3.02,3.12],[12.21,3.08]]);
        side(true,-1,[[9.19,3.32,true]],[[9.15,3.12]]);
        side(true,1,[[4.85,3.21]],[[3.45,3.04],[12.89,3.06]]);
        run(false,8.15,right+.23,w-.36,[[12.38,2.42]]);
        run(false,5.89,.36,left-.23,[[2.66,2.73]]);
        counter(3.32,11.92,3.22,1.19,0,'chart');
        cache(12.42,10.73);
        run(false,9.99,right+.23,w-.36,[[11.71,2.34]],3.8);
        run(false,10.72,.36,left-.23,[[3.88,2.61]],3.8);
        counter(2.22,5.75,1.17,3.13,3.8,'radio',1.51);
        counter(13.92,11.79,2.21,1.1,3.8,'radio',1.51);
        find(11.54,13.96,'Distress tape');
      }else{
        // Ferry departures. Two short waiting lanes, a ticket office and
        // a broad boarding concourse across the rear of the building.
        side(false,-1,[[7.24,3.35],[14.15,3.68]],[[3.5,3.41],[10.17,3.21]]);
        side(false,1,[[10.88,4.16]],[[5.1,3.46],[13.65,3.18]]);
        side(true,-1,[[2.58,2.83]],[[2.21,2.61],[13.54,2.56]]);
        side(true,1,[],[[3.56,3.1],[11.75,3.49]]);
        for(const z of [4.65,8.72])counter(9.14,z,4.56,1.35,0,'seat');
        run(true,12.97,6.72,d-.36,[[9.28,2.49]]);
        run(false,6.84,13.09,w-.36,[]);
        cache(15.11,12.86);
        run(false,6.99,right+.23,w-.36,[[7.83,2.7],[14.02,2.49]],3.8);
        counter(9.39,11.32,1.11,3.04,3.8,'rack');
      }
    }else if(id==='blackwater'){
      if(style===0){
        // Pressure vessel hall. One long return passage behind the stair
        // leads to a boarded bypass. From the platform, cross to metering.
        side(false,-1,[],[[3.51,3.06],[10.77,3.34]]);
        side(false,1,[[7.9,3.54]],[[4.13,3.53],[12.64,3.16]]);
        side(true,-1,[[3.63,3.32]],[[3.62,3.03],[13.95,3.35]]);
        side(true,1,[[5.32,3.24],[13.83,3.04,true]],[[8.43,3.38]]);
        for(const z of [5.51,11.51])counter(4.8,z,2.73,2.73,0,'pressure',3.49);
        run(false,8.49,.36,3.68,[]);
        cache(2.11,14.87);
        run(false,8.31,.36,left-.23,[[6.81,2.67]],3.8);
        run(true,8.17,8.43,13.93,[],3.8);
        counter(4.71,10.48,3.81,1.1,3.8,'radio',1.51);
        find(4.12,13.06,'Pressure log');
      }else if(style===1){
        // Three-sided machine shop around the hoist, with a cross passage
        // behind the service bays and an offset equipment cage on floor two.
        side(false,-1,[[7.48,4.19]],[[3.13,3.01],[11.8,3.29]]);
        side(false,1,[[4.8,3.9],[13.19,3.21]],[[6.25,3.14],[13.44,3.07]]);
        side(true,-1,[],[[3.09,2.94],[13.74,3.07]]);
        side(true,1,[[4.01,3.44]],[[8.03,3.21]]);
        run(true,10.98,.36,10.71,[[4.08,2.48]]);
        run(false,10.59,11.1,w-.36,[[13.9,2.35]]);
        counter(7.41,7.51,2.03,4.61,0,'lathe',1.74);
        counter(14.88,7.71,1.13,3.68,0,'rack');
        run(true,10.02,6.63,d-.36,[[12.58,2.82]],3.8);
        run(false,6.75,10.14,w-.36,[],3.8);
        counter(6.97,4.31,3.89,1.58,3.8,'table');
        cache(13.34,9.82,3.8);
      }else if(style===2){
        // Substation. Staggered high cabinets create blind corners. The
        // upstairs control room has sight lines along the south windows.
        side(false,-1,[[4.55,3.24]],[[3.5,3.04],[11.23,3.51]]);
        side(false,1,[[3.47,3.18],[12.69,3.19]],[[4.81,3.11],[12.2,3.12]]);
        side(true,-1,[[8.52,3.17,true]],[[4.01,3.06],[13.27,3.21]]);
        side(true,1,[],[[8.48,3.46]]);
        for(const [x,z] of [[3.81,5.37],[6.15,11.31]])counter(x,z,4.6,1.43,0,'bank',2.39);
        cache(3.25,13.88);
        run(true,6.4,.36,d-.36,[[3.98,2.71],[12.94,2.79]],3.8);
        counter(3.11,8.37,1.16,4.39,3.8,'radio',1.51);
        counter(8.24,7.11,1.12,3.51,3.8,'bank',2.39);
      }else{
        // Wet lab. Linked sample rooms run down one side of a central
        // circulation loop, with a separate upstairs analysis wing.
        side(false,-1,[[7.61,3.47]],[[3.28,2.97],[12.64,3.33]]);
        side(false,1,[],[[6.1,3.48],[13.21,3.02]]);
        side(true,-1,[[3.51,3.19],[13.51,3.13]],[[4.27,3.12],[12.64,3.09]]);
        side(true,1,[[7.34,3.61]],[[3.41,3.08],[13.38,3.2]]);
        run(true,10.89,.36,12.86,[[4.23,2.49],[10.86,2.34]]);
        run(false,12.74,11.01,w-.36,[]);
        counter(13.45,7.3,1.62,4.45,0,'sample',1.95);
        counter(2.6,8.08,1.34,4.33,0,'sample',1.95);
        run(false,9.88,right+.23,w-.36,[[12.58,2.42]],3.8);
        counter(12.78,5.73,4.76,1.35,3.8,'sample',1.95);
        cache(13.61,12.8,3.8);
      }
    }else if(style===0){
      // A twin-bay firehouse. The small left bay can be defended from the
      // inner doorway. The rear access lane stays open around the watch room.
      side(false,-1,[[3.46,3.58,true],[9.73,3.62]],[[3.4,3.56],[9.34,3.4]]);
      side(false,1,[[8.71,2.93]],[[4.18,3.36],[12.42,3.21]]);
      side(true,-1,[[13.28,3.03]],[[3.75,2.88],[12.95,3.6]]);
      side(true,1,[],[[14.78,2.59]]);
      run(true,6.52,.36,10.55,[[7.41,2.37]]);
      run(false,10.43,.36,6.4,[]);
      counter(1.29,4.92,.95,3.65,0,'hose',1.82);
      counter(10.92,13.85,2.66,1);
      run(false,9,.36,left-.23,[[3.42,2.85],[9.28,2.3]],3.8);
      counter(7.18,4.03,1.47,3.25,3.8,'table');
      cache(4.41,8.98);
    }else if(style===1){
      // The market's centre stair divides two broad trading aisles. Cutting
      // through the back room bypasses the counters and the loading door.
      side(true,-1,[[3.24,3.9],[12.31,2.84]],[[3.3,3.48],[11.8,3.22]]);
      side(true,1,[[4.27,3.2]],[[6.87,3.82]]);
      side(false,-1,[[12.33,3.61]],[[3.47,3.68],[8.36,3.2],[13.41,3.58]]);
      side(false,1,[],[[13.15,3.32]]);
      run(false,9.52,right+.23,w-.36,[[13.55,2.67]]);
      counter(3.81,6.78,1.53,4.12,0,'fish');
      counter(13.23,6.56,3.22,1.18,0,'fish');
      run(true,11.12,.36,10.04,[[3.37,2.52]],3.8);
      counter(3.51,7.28,3.74,1.26,3.8);
      cache(14.18,11.41,3.8);
    }else if(style===2){
      // A radio suite with a narrow entrance gallery, return corridor and
      // a reinforced side entrance. Upstairs has a separate equipment room.
      side(false,-1,[[6.95,3.17]],[[2.56,2.91],[9.8,3.91]]);
      side(false,1,[[6.64,2.92]],[[2.64,3],[11.36,3.41]]);
      side(true,-1,[[2.62,2.79]],[[14.72,3.12]]);
      side(true,1,[[9.11,3.28,true]],[[4.37,3.15],[12.56,3.04]]);
      run(true,8.37,5.16,13.07,[[9.11,2.54]]);
      run(false,5.28,8.49,w-.36,[]);
      run(false,12.95,8.49,w-.36,[]);
      counter(11.12,6.33,3.5,1.05,0,'rack');
      run(false,8.79,right+.23,w-.36,[[6.44,2.37]],3.8);
      counter(9.92,5.68,3.71,1.36,3.8,'radio',1.51);
      cache(11.62,11.53);
    }else{
      // The hotel has a lobby desk, two side rooms off an open corridor,
      // and an upstairs gallery with an offset partition.
      side(true,-1,[[7.89,3.65]],[[3.23,3.2],[8.09,3.17],[12.82,2.95]]);
      side(true,1,[[13.62,2.55]],[[2.12,2.69]]);
      side(false,-1,[[10.44,3.6]],[[4.14,3.75],[11.06,3.69]]);
      side(false,1,[[10.44,3.2]],[[4.15,3.59],[14.99,2.73]]);
      run(false,5.26,.36,7.65,[[4.03,2.55]]);
      run(true,7.53,.36,5.14,[]);
      run(false,10.59,.36,7.65,[[3.25,2.38]]);
      run(true,7.53,10.71,d-.36,[]);
      counter(12.38,7.61,1.15,4.43,0,'rack');
      run(true,8.92,5.09,d-.36,[[8.36,2.78]],3.8);
      counter(4.64,8.23,1.17,4.37,3.8,'luggage',1.51);
      find(4.11,12.32,'Brass room key');
      cache(11.9,11.96,3.8);
    }
  }
}

// The inner and outer ring roads are continuous. Keep the centre of each
// street clear for the metro descent, the four gate pairs and the two forges.
function streetscape(id,layout){
  const trees=id==='town',freight=id==='pier';
  for(const side of [-1,1])for(const cross of [true,false]){
    const lane=(cross?0:2)+(side>0?1:0);
    function add(detail,t,r,long,short,h,turn=false,kind='street'){
      const x=(cross?t:r)*side,z=(cross?-r:t)*side;
      const w=(cross!==turn)?long:short,d=(cross!==turn)?short:long;
      layout.blocks.push({x,z,w,d,h,bottom:0,kind,detail,lane,outer:true,
        x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2});
    }
    function island(t,r,turn){
      if(trees)add('garden',t,r,4.75,2.03,1.12,turn);
      else if(freight)add('freight',t,r,5.99,2.42,2.59,turn,'bin');
      else add('transformer',t,r,4.27,2.28,2.19,turn,'bin');
    }
    function shelter(t,r){
      add(trees?'market':freight?'dispatch':'boiler',t,r,4.22,2.64,trees?3.03:freight?3.61:4.23);
    }
    function van(t,r,turn){add('rescue',t,r,5.81,2.27,2.41,turn,'van')}
    function roadblock(t,r,turn=false){add('roadblock',t,r,3.86,1.16,1.11,turn)}
    // Three playable routes above the street. The flat tops are wide
    // enough to vault up or to sprint across the gaps in either direction.
    if(cross&&side===1){
      if(trees){
        shelter(-20.5,35.7);island(-16.7,44.4,false);
        van(-.8,36.3,false);roadblock(-4.5,46);
        for(const t of [6.4,12.8,19.2])add('float',t,44.6,4.31,2.68,1.74,false,'bin');
        shelter(20.33,33.68);
      }else if(freight){
        add('drumRack',-21.8,37.4,4.6,2.56,1.88,true,'bin');
        roadblock(-15,44.7,true);shelter(-1.5,35);
        for(const t of [4.2,12.1,20])island(t,43.91,false);
        van(19.4,34.82,false);
      }else{
        van(-20.34,34.63,true);shelter(-16.5,44.5);island(.44,35.74,false);
        for(const t of [6.6,12.61,18.62])island(t,45.23,false);
        roadblock(18.21,34.57,true);shelter(23.31,39.11);
      }
    }else if(cross){
      shelter(-21,35.5);island(-17,44.2,false);
      roadblock(-4.5,46);van(1.4,35,side<0);
      island(5.5,44.9,true);roadblock(18.45,33.62);shelter(20.33,43);
    }else if(freight){
      // Winch drums at the working quay alternate with stacked freight.
      island(-20.26,34.63,false);shelter(-18.28,44.3);
      add('drumRack',-10.2,42.7,4.6,2.56,1.88,true,'bin');
      roadblock(-8.11,34.46,true);island(5.2,44.51,false);
      van(13.6,34.1,false);roadblock(17.3,44.02,true);
    }else if(!trees){
      // An offset double row of pressure vessels breaks up the service road.
      shelter(-19.72,35.21);island(-13.7,44.05,true);
      shelter(-10.6,35.21);roadblock(-4.22,42.18,true);
      van(8.64,44,false);island(11.68,34.51,true);
      shelter(19.86,39.92);
    }else{
      island(-20.26,34.63,false);van(-13.25,44.3,false);
      roadblock(-10.17,34,true);shelter(-1.53,45);
      island(9.61,42.85,true);shelter(14.4,34.99);roadblock(21.8,44.08);
    }
  }
}
