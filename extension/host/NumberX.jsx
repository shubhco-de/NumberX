/* NumberX host bridge. ES3-compatible; no QE calls, no saved changes to user projects. */
var NumberXHost = (function () {
    function quote(s) {
        return '"' + String(s).replace(/[\x00-\x1f"\\\u2028\u2029]/g, function(c) {
            return '\\u' + ('0000' + c.charCodeAt(0).toString(16)).slice(-4);
        }) + '"';
    }
    function serialize(obj) {
        if (obj === null || typeof obj === 'undefined') return 'null';
        if (typeof obj === 'string') return quote(obj);
        if (typeof obj === 'boolean') return obj ? 'true' : 'false';
        if (typeof obj === 'number') return isFinite(obj) ? String(obj) : 'null';
        var pairs = [], k;
        for (k in obj) if (obj.hasOwnProperty(k)) pairs.push(quote(k) + ':' + serialize(obj[k]));
        return '{' + pairs.join(',') + '}';
    }
    function fail(s) { throw new Error(s); }
    function asPath(file) { return file ? String(new File(file).fsName) : ''; }
    function media(c) {
        try { return asPath(c.projectItem.getMediaPath()); } catch (_) { return ''; }
    }
    function id(c) { return String(c.nodeId); }
    function fromTime(t, tpf) {
        var n = Math.round(Number(t.ticks) / tpf);
        if (!isFinite(n)) fail('Premiere returned an invalid clip time.');
        return n;
    }
    function state() {
        var p = app.project, seq = p && p.activeSequence;
        if (!seq) fail('Open a sequence in Premiere Pro, then try again.');
        var settings = seq.getSettings(), tpf = Number(seq.timebase);
        if (!tpf || !settings.videoFrameWidth || !settings.videoFrameHeight) fail('Sequence settings unavailable.');
        var where = '', pick = null, count = 0, i,j,tr,c;
        try { where = asPath(p.path); } catch (_) {}
        for (i=0;i<seq.videoTracks.numTracks;i++) {
            tr=seq.videoTracks[i];
            for (j=0;j<tr.clips.numItems;j++) {
                c=tr.clips[j];
                if (c.isSelected()) {
                    count++;
                    if (count===1) pick={track:i, clipId:id(c), media:media(c), start:fromTime(c.start,tpf), end:fromTime(c.end,tpf)};
                }
            }
        }
        return {project:where, sequence:String(seq.sequenceID), sequenceName:String(seq.name), width:Number(settings.videoFrameWidth),
          height:Number(settings.videoFrameHeight), ticks:tpf, head:fromTime(seq.getPlayerPosition(),tpf), selection:count===1?pick:null, count:count};
    }
    function blocked(track) {
        return !!((track.isLocked && track.isLocked()) || (track.isMuted && track.isMuted()));
    }
    function overlaps(tr,start,end,tpf,ignore) {
        var lists=[tr.clips,tr.transitions],k,j,c;
        for(k=0;k<lists.length;k++) if(lists[k]) {
            for(j=0;j<lists[k].numItems;j++) {
                c=lists[k][j];
                if(k===0 && ignore && id(c)===ignore)continue;
                if(fromTime(c.start,tpf)<end && fromTime(c.end,tpf)>start)return true;
            }
        }
        return false;
    }
    function slot(seq, start, frames, lowest, tpf) {
        var first=lowest,i,j,tr,c,occupied;
        // Stay above every visible item crossing this time span.
        for(i=lowest;i<seq.videoTracks.numTracks;i++){
            tr=seq.videoTracks[i];
            if(!(tr.isMuted && tr.isMuted()) && overlaps(tr,start,start+frames,tpf,null))first=i+1;
        }
        for(i=first;i<seq.videoTracks.numTracks;i++){
            tr=seq.videoTracks[i];
            if(!blocked(tr)&&!overlaps(tr,start,start+frames,tpf,null))return i;
        }
        fail('No clear video track above the scene. Add an empty track at the top, then retry.');
    }
    function getClip(tr, cid) {
        var i;
        for(i=0;i<tr.clips.numItems;i++)if(id(tr.clips[i])===cid)return tr.clips[i];
        fail('The target clip has changed. Select it again.');
    }
    function verify(a,b) {
        if(a.project!==b.project || a.sequence!==b.sequence || a.ticks!==b.ticks || a.width!==b.width || a.height!==b.height)
            fail('Active sequence or settings changed. Please retry.');
    }
    function verifyPick(a,b) {
        if(!a || !b || a.track!==b.track || a.clipId!==b.clipId || a.media!==b.media || a.start!==b.start || a.end!==b.end)
            fail('Select the same single video clip and retry.');
    }
    function freshItem(filename) {
        var p=app.project,root=p.rootItem,i,item,bin=null,path=asPath(filename);
        for (i=0;i<root.children.numItems;i++){
            item=root.children[i];
            if(item.name==='NumberX' && item.type===ProjectItemType.BIN){bin=item;break;}
        }
        if(!bin)bin=root.createBin('NumberX');
        if(!bin || !p.importFiles([path],true,bin,false))fail('Premiere could not import the movie. Try importing the saved MOV manually.');
        for(i=bin.children.numItems-1;i>=0;i--){
            item=bin.children[i];
            try{if(asPath(item.getMediaPath())===path)return item;}catch(_){}
        }
        fail('Movie imported, but its Project item could not be located. Drag it from the NumberX bin.');
    }
    function unique(projectItem) {
        var q=app.project.sequences,i,j,k,t,c,total=0;
        for(i=0;i<q.numSequences;i++){
            for(j=0;j<q[i].videoTracks.numTracks;j++){
                t=q[i].videoTracks[j];
                for(k=0;k<t.clips.numItems;k++){
                    c=t.clips[k];
                    if(c.projectItem && id(c.projectItem)===id(projectItem))total++;
                    if(total>1)return false;
                }
            }
        }
        return total===1;
    }
    function plan(q,st,seq){
        verify(st,q.seq);
        if(!isFinite(q.frames)||q.frames<2||q.frames!==Math.floor(q.frames))fail('Invalid render duration.');
        var mode=q.mode, target=st.selection,start=q.seq.head,low=0,tr,c,track;
        if(mode==='align' || mode==='update'){
            verifyPick(target,q.seq.selection);
            start=target.start;low=target.track+1;
            if(mode==='align' && start+q.frames>target.end)fail('Shorten the animation or hold to fit the selected clip.');
            if(mode==='update'){
                if(!/\/NumberX-[a-f0-9]{24}\.mov$/i.test(target.media))fail('Choose an original NumberX counter.');
                tr=seq.videoTracks[target.track];c=getClip(tr,target.clipId);
                if(blocked(tr))fail('First unlock and unmute the counter track.');
                if(!unique(c.projectItem))fail('This source is used more than once. Create a new counter to keep the other copies intact.');
                if(fromTime(c.inPoint,st.ticks)!==0 || (c.getSpeed && Math.abs(c.getSpeed()-1)>.0001) || (c.isSpeedReversed && c.isSpeedReversed()))
                    fail('This counter is trimmed or retimed. Use Create counter to keep that edit.');
                if(q.frames!==target.end-target.start || q.originalFrames!==q.frames)
                    fail('Update keeps the existing duration. Match the original length or create a new counter.');
                return {track:target.track,start:start};
            }
        }else if(mode!=='create')fail('Invalid command.');
        if(!isFinite(start)||start<0||start!==Math.floor(start))fail('Move the playhead into the sequence.');
        track=slot(seq,start,q.frames,low,st.ticks);
        return {track:track,start:start};
    }
    function commit(q,st,seq){
        var p=plan(q,st,seq), file=asPath(q.file),tr=seq.videoTracks[p.track],clip,old,ans,item,j,newClip,actual;
        if(!/\/NumberX-[a-f0-9]{24}\.mov$/i.test(file) || !(new File(file)).exists)fail('The rendered counter cannot be found.');
        if(q.mode==='update'){
            clip=getClip(tr,st.selection.clipId);item=clip.projectItem;old=media(clip);
            if(!item.canChangeMediaPath || !item.canChangeMediaPath())fail('Premiere cannot relink this counter. Create a new one instead.');
            ans=item.changeMediaPath(file,false);
            if(asPath(item.getMediaPath())!==file){
                if(asPath(item.getMediaPath())!==old)try{item.changeMediaPath(old,false);}catch(_){}
                fail('Premiere did not accept the new media. Check the selected counter.');
            }
            return {track:p.track,action:'updated'};
        }
        item=freshItem(file);
        // A second check immediately before overwrite protects clips changed during rendering.
        var current=state();
        verify(st,current);
        if(q.mode==='align'){
            clip=getClip(seq.videoTracks[st.selection.track],st.selection.clipId);
            if(fromTime(clip.start,st.ticks)!==p.start||fromTime(clip.end,st.ticks)<p.start+q.frames)
               fail('The original clip moved. The finished counter is in the NumberX bin.');
        }
        if(item.getOutPoint && item.getInPoint){
            actual=fromTime(item.getOutPoint(1),st.ticks)-fromTime(item.getInPoint(1),st.ticks);
            if(actual>0 && Math.abs(actual-q.frames)>1)fail('Premiere interpreted a different duration. Check the movie in the NumberX bin.');
        }
        if(blocked(tr)||overlaps(tr,p.start,p.start+Math.max(q.frames,actual||0),st.ticks,null))
            fail('Track changed during import. No movie was placed.');
        tr.overwriteClip(item,String(Math.round(p.start*st.ticks)));
        for(j=0;j<tr.clips.numItems;j++){
            clip=tr.clips[j];
            if(clip.projectItem && id(clip.projectItem)===id(item) && fromTime(clip.start,st.ticks)===p.start){newClip=clip;break;}
        }
        if(!newClip)fail('Insertion could not be verified. Check the timeline and NumberX bin before retrying.');
        try{
            var oldSelection=seq.getSelection();
            for(j=0;j<oldSelection.length;j++)oldSelection[j].setSelected(false,false);
            newClip.setSelected(true,true);
        }catch(_){}
        return {track:p.track,action:'created'};
    }
    function run(q){
        try{
            var st=state(),seq=app.project.activeSequence,r;
            if(q.op==='state')r=st;
            else if(q.op==='plan')r=plan(q,st,seq);
            else if(q.op==='commit')r=commit(q,st,seq);
            else fail('Unknown NumberX operation.');
            return serialize({ok:true,data:r});
        }catch(e){return serialize({ok:false,error:String(e.message||e)});}
    }
    return {run:run};
}());
