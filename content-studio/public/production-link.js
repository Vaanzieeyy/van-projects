const project=new URLSearchParams(location.search).get('project');
location.replace('/#tools/video'+(project?'?project='+encodeURIComponent(project):''));
