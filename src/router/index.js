import {createRouter, createWebHistory} from "vue-router";
import {routes} from "./routes.js";
import {cMessage} from "../utils/message.js";



const router = createRouter({
    history: createWebHistory(),
    routes: routes,
})



router.beforeEach(async (to) => {
  
   
})




export default router