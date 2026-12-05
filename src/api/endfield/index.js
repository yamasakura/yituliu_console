/**
 * 终末地后端 API
 */
import request from './request'

const API_NAME = '/admin'

export default {

    /**
     * 按URL分组的每日访问量（Top 30 URL）
     * 返回 [{url, data:[{period, count}]}]
     */
    getAccessDaily(params) {
        return request({
            url: `${API_NAME}/access-log/url/daily`,
            method: 'get',
            params: params
        })
    },

    /**
     * 每个URL总访问次数排名（Top 15 + 其他）
     * 返回 [{url, totalCount}]
     */
    getAccessTotal(params) {
        return request({
            url: `${API_NAME}/access-log/url/total`,
            method: 'get',
            params: params
        })
    },

    /**
     * 每小时总访问量统计
     * 返回 [{period, count}]
     */
    getAccessHourly(params) {
        return request({
            url: `${API_NAME}/access-log/hourly`,
            method: 'get',
            params: params
        })
    },

    /**
     * 每日总访问量统计
     * 返回 [{period, count}]
     */
    getAccessDailyTotal(params) {
        return request({
            url: `${API_NAME}/access-log/daily`,
            method: 'get',
            params: params
        })
    },

}
