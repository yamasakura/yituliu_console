import {defineConfig} from 'vite'
import vue from '@vitejs/plugin-vue'
import {visualizer} from "rollup-plugin-visualizer";

// 自定义插件，用于生成构建时间
function buildTimePlugin() {
    return {
        name: 'build-time-plugin',
        config: () => {
            const now = new Date();
            const formattedTime = `${now.getFullYear()}/${now.getMonth() + 1}/${now.getDate()} ${now.getHours()}:${now.getMinutes()}`;
            return {
                define: {
                    // 注入环境变量
                    'import.meta.env.BUILD_TIME': JSON.stringify(formattedTime),
                },
            };
        },
    };
}

export default defineConfig({
    plugins: [
        vue(),
        visualizer({
            open: true,
            gzipSize: true,
        }),
        buildTimePlugin()
    ],
})
