'use client';
import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { PerspectiveCamera, Vector3 } from 'three';
import { exhibits } from './gtaOutings';
import { shot } from './shot';

/** Use the same gallery, models and lights the visitor is standing in. The postcard
 * camera is temporary so capturing a display never moves the player's own camera. */
export default function ExhibitCamera(){
  const {gl,scene,camera}=useThree();
  useEffect(()=>{
    shot.exhibit=(id:string)=>{
      const index=exhibits.findIndex(car=>car.id===id), room=scene.getObjectByName('room');
      if(index<0||!room)return null;
      const x=(index-1)*5.25, aspect=gl.domElement.width/gl.domElement.height;
      const frame=new PerspectiveCamera(42,aspect,.05,180);
      const distance=Math.max(1,1.25/aspect);
      frame.position.copy(room.localToWorld(new Vector3(x+3.7*distance,1.02+2.5*distance,-3.6+4.7*distance)));
      frame.lookAt(room.localToWorld(new Vector3(x,.95,-3.6)));frame.updateMatrixWorld();
      try{gl.render(scene,frame);return gl.domElement.toDataURL('image/jpeg',.92);}
      finally{gl.render(scene,camera);}
    };
    return ()=>{shot.exhibit=null;};
  },[gl,scene,camera]);
  return null;
}

