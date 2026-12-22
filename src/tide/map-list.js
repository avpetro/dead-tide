// The room admission check, portable client and visibility builder share IDs.
// Keep the existing weekly rotation independent of ordinary map releases.
export const siteMaps={
  aquarium:{name:'Blue Hour Aquarium',patch:'Tide keeper',power:'Backwash',place:'Ocean tunnel',light:'Blue hour',route:'West passage',
    hint:'Press E at either pump to sweep the tunnel. Hit the other pump within 12 seconds to send a stronger wave back.'},
  mesa:{name:'Red Mesa Array',patch:'Line technician',power:'Live circuit',place:'Receiver No. 1',light:'Golden hour',route:'Service lane',
    hint:'Press E at two pylons to electrify the space between them. Link the third before the current dies to fence in the horde.'},
  abbey:{name:'Saint Orison Abbey',patch:'Bell ringer',power:'Vigil',place:'Bell Nave',light:'First light',route:'Side doors',
    hint:'Collect both embers with E and take them to the bell rope. Ring the bell to revive the fallen and stun nearby infected.'}
};
export const roomMaps=['ashfield','vesper','town','pier','blackwater','evergreen','eden','fortress',...Object.keys(siteMaps)];
