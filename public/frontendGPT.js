function requestSmartSearch(request, params) {
    return request("/smart-search?" + params.toString());
}