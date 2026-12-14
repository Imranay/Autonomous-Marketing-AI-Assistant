import axios from 'axios'

const api = axios.create({
  baseURL: '/api',
  timeout: 60000,
})

api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const msg = error.response?.data?.detail || error.message || 'Unknown error'
    return Promise.reject(new Error(msg))
  }
)

// Campaigns
export const getCampaigns = () => api.get('/campaigns/')
export const getCampaign = (id) => api.get(`/campaigns/${id}`)
export const createCampaign = (data) => api.post('/campaigns/', data)
export const updateCampaign = (id, data) => api.patch(`/campaigns/${id}`, data)
export const deleteCampaign = (id) => api.delete(`/campaigns/${id}`)
export const getBudgetAllocation = (id) => api.get(`/analytics/budget-allocation/${id}`)
export const getTimeseries = (id, days = 7) => api.get(`/analytics/timeseries/${id}?days=${days}`)

// Experiments
export const getExperiments = (campaignId) => api.get(`/experiments/${campaignId ? `?campaign_id=${campaignId}` : ''}`)
export const createExperiment = (data) => api.post('/experiments/', data)
export const evaluateExperiment = (id) => api.post(`/experiments/${id}/evaluate`)
export const pauseExperiment = (id) => api.post(`/experiments/${id}/pause`)

// Analytics
export const getInsights = () => api.get('/analytics/insights')
export const getDecisions = (campaignId, limit = 50) =>
  api.get(`/analytics/decisions?limit=${limit}${campaignId ? `&campaign_id=${campaignId}` : ''}`)
export const approveDecision = (id) => api.post(`/analytics/decisions/${id}/approve`)

// Agent
export const triggerAgentRun = (campaignId) =>
  api.post(`/agent/run${campaignId ? `?campaign_id=${campaignId}` : ''}`)
export const getAgentStatus = () => api.get('/agent/status')

// Creatives
export const getCampaignAds = (campaignId) => api.get(`/creatives/ads/${campaignId}`)
export const generateCreatives = (campaignId, numVariants = 2) =>
  api.post(`/creatives/generate/${campaignId}?num_variants=${numVariants}`)
export const pauseAd = (adId) => api.post(`/creatives/ads/${adId}/pause`)
export const activateAd = (adId) => api.post(`/creatives/ads/${adId}/activate`)
export const deleteAd = (adId) => api.delete(`/creatives/ads/${adId}`)

// Settings
export const getSettingsView = () => api.get('/settings/')
export const saveSettings = (data) => api.post('/settings/', data)

export default api

