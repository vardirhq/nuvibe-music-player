import { create } from 'zustand';
import { Track, Album } from '../db/schema';

interface LibraryState {
  tracks: Track[];
  albums: Album[];
  searchQuery: string;
  filterArtist: string | null;
  filterAlbum: string | null;
  libraryFolders: string[];
  isScanning: boolean;
  
  setTracks: (tracks: Track[]) => void;
  setAlbums: (albums: Album[]) => void;
  setSearchQuery: (query: string) => void;
  setFilterArtist: (artist: string | null) => void;
  setFilterAlbum: (album: string | null) => void;
  setLibraryFolders: (folders: string[]) => void;
  setIsScanning: (scanning: boolean) => void;
  addTracks: (tracks: Track[]) => void;
  addAlbums: (albums: Album[]) => void;
}

export const useLibraryStore = create<LibraryState>((set) => ({
  tracks: [],
  albums: [],
  searchQuery: '',
  filterArtist: null,
  filterAlbum: null,
  libraryFolders: [],
  isScanning: false,
  
  setTracks: (tracks) => set({ tracks }),
  setAlbums: (albums) => set({ albums }),
  setSearchQuery: (query) => set({ searchQuery: query }),
  setFilterArtist: (artist) => set({ filterArtist: artist }),
  setFilterAlbum: (album) => set({ filterAlbum: album }),
  setLibraryFolders: (folders) => set({ libraryFolders: folders }),
  setIsScanning: (scanning) => set({ isScanning: scanning }),
  addTracks: (tracks) => set((state) => ({ tracks: [...state.tracks, ...tracks] })),
  addAlbums: (albums) => set((state) => ({ albums: [...state.albums, ...albums] })),
}));

