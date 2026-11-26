import client from '../../api/client.js';

export default {
  get: (path) => client.get('/anniversary' + path),
  post: (path, data) => client.post('/anniversary' + path, data),
  put: (path, data) => client.put('/anniversary' + path, data),
  delete: (path) => client.delete('/anniversary' + path),
};
