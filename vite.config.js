import {defineConfig} from 'vite';
import {offlinePack} from './server/offline.mjs';
import {attachRooms} from './server/rooms.mjs';
export default defineConfig({
  base:'./',build:{target:'es2022',chunkSizeWarningLimit:1500},
  server:{host:'127.0.0.1'},
  plugins:[offlinePack(),{
    name:'briar-bay-private-rooms',
    configureServer(server){if(server.httpServer)attachRooms(server.httpServer);},
    configurePreviewServer(server){if(server.httpServer)attachRooms(server.httpServer);}
  }]
});
