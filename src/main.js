import { createApp } from 'vue'

import '/src/assets/css/sprite_item.css'
import router from "./router/index.js";

import App from './App.vue'

const app = createApp(App)

app.use(router)

app.mount('#app')




