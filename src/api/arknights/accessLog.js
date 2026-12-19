/**
 * 明日方舟后端 - 访问统计 API
 */
import request from './request'

const API_NAME = '/admin'

function report(path, params, signal) {
    return request({url: `${API_NAME}/access-log/${path}`, method: 'get', params, signal})
}

export default {
    sites: (signal) => report('sites', undefined, signal),
    realtime: (params, signal) => report('realtime', params, signal),
    overview: (params, signal) => report('overview', params, signal),
    dimension: (params, signal) => report('dimension', params, signal),
    pages: (params, signal) => report('pages', params, signal),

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
