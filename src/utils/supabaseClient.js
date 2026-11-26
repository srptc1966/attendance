// Local API Mock of Supabase Client
// This routes all requests to our local JSON backend instead of Supabase.

class LocalSupabaseClient {
  channel() {
    const channelObj = {
      on: () => channelObj,
      subscribe: () => channelObj,
    };
    return channelObj;
  }
  
  removeChannel() {
    // no-op
  }

  from(table) {
    return new LocalQueryBuilder(table);
  }
}

class LocalQueryBuilder {
  constructor(table) {
    this.table = table;
    this._action = 'select';
    this._data = null;
    this._match = null;
    this._eqs = [];   // support multiple .eq() chains
    this._neq = null;
  }
  
  select() {
    // If not already insert/update/delete, set to select
    if (this._action !== 'insert' && this._action !== 'update' && this._action !== 'delete') {
      this._action = 'select';
    }
    return this;
  }
  
  insert(data) {
    this._action = 'insert';
    this._data = data;
    return this;
  }
  
  update(data) {
    this._action = 'update';
    this._data = data;
    return this;
  }
  
  delete() {
    this._action = 'delete';
    return this;
  }
  
  eq(column, value) {
    this._eqs.push({ column, value });
    return this;
  }
  
  neq(column, value) {
    this._neq = { column, value };
    return this;
  }
  
  match(criteria) {
    this._match = criteria;
    return this;
  }
  
  limit() {
    return this;
  }
  
  async execute() {
    try {
      const backendUrl = `http://${window.location.hostname}:4000`;
      const response = await fetch(`${backendUrl}/api/local-db`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          table: this.table,
          action: this._action,
          data: this._data,
          eqs: this._eqs,
          neq: this._neq,
          match: this._match
        })
      });
      const result = await response.json();
      return result; // { data: [...], error: null }
    } catch (error) {
      console.error('Local DB fetch error:', error);
      return { data: null, error };
    }
  }

  // Handle the chaining where insert/update ends with .select() or is directly awaited
  then(resolve, reject) {
    return this.execute().then(resolve).catch(reject);
  }
}

export const supabase = new LocalSupabaseClient();
