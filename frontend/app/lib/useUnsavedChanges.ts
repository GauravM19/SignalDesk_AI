'use client';
import {useEffect} from 'react';
import {installUnsavedChangesGuard} from './unsaved-changes.mjs';
export function useUnsavedChanges(active:boolean){
 useEffect(()=>{if(active)return installUnsavedChangesGuard(window);},[active]);
}
