import type { FaceId } from '../lib/cubeFaces';
import { createContext, useContext, useState, ReactNode } from 'react';

export type NetworkState = 'idle' | 'focused' | 'conversation';
/** a: the scrolling home. b: the 3D cube. */
export type HomeVersion = 'a' | 'b';

interface NetworkStateContextValue {
  networkState: NetworkState;
  setNetworkState: (state: NetworkState) => void;
  pageBackground: string | null;
  setPageBackground: (color: string | null) => void;
  detailTextColor: string | null;
  setDetailTextColor: (color: string | null) => void;
  dataVersion: number;
  bumpDataVersion: () => void;
  editorMode: boolean;
  setEditorMode: (m: boolean) => void;
  editorAuthed: boolean;
  setEditorAuthed: (v: boolean) => void;
  saveRequestVersion: number;
  requestSave: () => void;
  homeVersion: HomeVersion;
  setHomeVersion: (version: HomeVersion) => void;
  /** Face of the cube in front, or the one it is turning to. The menu marks its section. */
  cubeFront: FaceId;
  setCubeFront: (face: FaceId) => void;
  /** Face the menu asked for, until the cube takes the request. */
  cubeRequest: FaceId | null;
  requestCubeFace: (face: FaceId | null) => void;
}

const NetworkStateContext = createContext<NetworkStateContextValue>({
  networkState: 'idle',
  setNetworkState: () => {},
  pageBackground: null,
  setPageBackground: () => {},
  detailTextColor: null,
  setDetailTextColor: () => {},
  dataVersion: 0,
  bumpDataVersion: () => {},
  editorMode: false,
  setEditorMode: () => {},
  editorAuthed: false,
  setEditorAuthed: () => {},
  saveRequestVersion: 0,
  requestSave: () => {},
  homeVersion: 'a',
  setHomeVersion: () => {},
  cubeFront: 'case_studies',
  setCubeFront: () => {},
  cubeRequest: null,
  requestCubeFace: () => {},
});

const HOME_VERSION_KEY = 'home_version';

function savedHomeVersion(): HomeVersion {
  try { return localStorage.getItem(HOME_VERSION_KEY) === 'b' ? 'b' : 'a'; } catch { return 'a'; }
}

export function NetworkStateProvider({ children }: { children: ReactNode }) {
  const [networkState, setNetworkState] = useState<NetworkState>('idle');
  const [pageBackground, setPageBackground] = useState<string | null>(null);
  const [detailTextColor, setDetailTextColor] = useState<string | null>(null);
  const [dataVersion, setDataVersion] = useState(0);
  const [editorMode, setEditorMode] = useState(false);
  const [editorAuthed, setEditorAuthed] = useState(false);
  const [saveRequestVersion, setSaveRequestVersion] = useState(0);

  const [homeVersion, setHomeVersionState] = useState<HomeVersion>(savedHomeVersion);

  const [cubeFront, setCubeFront] = useState<FaceId>('case_studies');
  const [cubeRequest, requestCubeFace] = useState<FaceId | null>(null);

  const setHomeVersion = (version: HomeVersion) => {
    setHomeVersionState(version);
    try { localStorage.setItem(HOME_VERSION_KEY, version); } catch { /* storage unavailable */ }
  };
  const bumpDataVersion = () => setDataVersion(v => v + 1);
  const requestSave = () => setSaveRequestVersion(v => v + 1);

  return (
    <NetworkStateContext.Provider value={{
      networkState, setNetworkState,
      pageBackground, setPageBackground,
      detailTextColor, setDetailTextColor,
      dataVersion, bumpDataVersion,
      editorMode, setEditorMode,
      editorAuthed, setEditorAuthed,
      saveRequestVersion, requestSave,
      homeVersion, setHomeVersion,
      cubeFront, setCubeFront,
      cubeRequest, requestCubeFace,
    }}>
      {children}
    </NetworkStateContext.Provider>
  );
}

export function useNetworkState() {
  return useContext(NetworkStateContext);
}
