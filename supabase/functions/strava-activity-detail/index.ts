import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { corsHeadersFor, decryptToken, encryptToken, exchangeStravaToken, getAdminClient, getStravaCredentials, json, requireUser } from "../_shared/strava.ts";
Deno.serve(async (req: Request) => {
 const reply = (data: unknown, status = 200) => json(data, status, req);
 if(req.method==="OPTIONS") return new Response("ok",{headers:corsHeadersFor(req)});
 if(req.method!=="POST") return reply({error:"method_not_allowed"},405);
 try {
  const user=await requireUser(req); if(!user)return reply({error:"authentication_required"},401);
  const body=await req.json().catch(()=>({})); const activityId=String(body?.activity_id||"");
  if(!/^\d{1,30}$/.test(activityId))return reply({error:"invalid_activity_id"},400);
  const admin=getAdminClient();
  const {data:activity,error:activityError}=await admin.from("strava_activities").select("provider_activity_id,name,sport_type,started_at,distance_m,moving_time_seconds,elapsed_time_seconds,total_elevation_gain_m").eq("user_id",user.id).eq("provider","strava").eq("provider_activity_id",activityId).maybeSingle();
  if(activityError)return reply({error:"activity_lookup_failed"},500); if(!activity)return reply({error:"activity_not_found"},404);
  const {data:connection,error:connectionError}=await admin.from("strava_connections").select("*").eq("user_id",user.id).maybeSingle();
  if(connectionError)return reply({error:"connection_lookup_failed"},500); if(!connection)return reply({error:"strava_not_connected"},409);
  const {clientId,clientSecret}=getStravaCredentials(); let accessToken=await decryptToken(connection.access_token_ciphertext,connection.access_token_iv);
  if(Number(connection.expires_at)<=Math.floor(Date.now()/1000)+300){
   const refreshToken=await decryptToken(connection.refresh_token_ciphertext,connection.refresh_token_iv);
   const refreshed=await exchangeStravaToken(new URLSearchParams({client_id:clientId,client_secret:clientSecret,grant_type:"refresh_token",refresh_token:refreshToken}));
   if(!refreshed.access_token||!refreshed.refresh_token||!refreshed.expires_at)return reply({error:"token_refresh_incomplete"},502);
   accessToken=String(refreshed.access_token); const access=await encryptToken(accessToken),refresh=await encryptToken(String(refreshed.refresh_token));
   const {error}=await admin.from("strava_connections").update({access_token_ciphertext:access.ciphertext,access_token_iv:access.iv,refresh_token_ciphertext:refresh.ciphertext,refresh_token_iv:refresh.iv,expires_at:Number(refreshed.expires_at),updated_at:new Date().toISOString()}).eq("user_id",user.id);
   if(error)return reply({error:"token_rotation_storage_failed"},500);
  }
  const headers={Authorization:"Bearer "+accessToken};
  const response=await fetch("https://www.strava.com/api/v3/activities/"+activityId,{headers});
  if(response.status===401)return reply({error:"strava_authorization_revoked"},401);
  if(!response.ok)return reply({error:"strava_detail_api_error_"+response.status},502);
  const detail=await response.json(); let streams:Record<string,unknown>={};
  const streamResponse=await fetch("https://www.strava.com/api/v3/activities/"+activityId+"/streams?keys=latlng,altitude,distance,time,heartrate,cadence,watts,grade_smooth&key_by_type=true",{headers});
  if(streamResponse.ok){const payload=await streamResponse.json();if(Array.isArray(payload)){for(const item of payload)streams[item.type]=item.data;}else if(payload&&typeof payload==="object"){for(const [key,value] of Object.entries(payload))streams[key]=value&&typeof value==="object"&&"data" in value?value.data:value;}}
  else if(streamResponse.status===401)return reply({error:"strava_authorization_revoked"},401);
  return reply({activity,detail:{description:detail.description||null,average_speed:detail.average_speed??null,max_speed:detail.max_speed??null,average_heartrate:detail.average_heartrate??null,max_heartrate:detail.max_heartrate??null,average_watts:detail.average_watts??null,kilojoules:detail.kilojoules??null,calories:detail.calories??null,map:{summary_polyline:detail.map?.summary_polyline||null,polyline:detail.map?.polyline||null},start_latlng:detail.start_latlng||null,end_latlng:detail.end_latlng||null,device_name:detail.device_name||null},streams});
 }catch(error){console.error("Strava activity detail failed",error instanceof Error?error.message:"unknown");return reply({error:"activity_detail_unavailable"},502);}
});