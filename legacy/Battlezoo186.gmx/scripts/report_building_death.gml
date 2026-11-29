var v = argument0;



with obj_infoline
{
    if team = v.team
    {
        destroyed_buildings += 1;
    }
    
}

with obj_statcounter
{
    var current_player_stats = ds_map_find_value(game_stats, "player_" + string(v.team)); 
    
    var current_value = ds_map_find_value(current_player_stats,v.name + " lost");
    ds_map_replace(current_player_stats,v.name + " lost", current_value+1)    
    
    var current_value =  ds_map_find_value(current_player_stats,"buildings lost")
    ds_map_replace(current_player_stats,"buildings lost", current_value+1) 
}

with v.my_p
{
     
    var current_empty_buildings = ds_map_find_value(p_buildings,"0");
    var new_empty_buildings = current_empty_buildings + 1;
    ds_map_replace(p_buildings,"0",new_empty_buildings);
    var planet_team_buildings = ds_map_find_value(p_buildings,string(v.team))
    var index = ds_list_find_index(planet_team_buildings,v.name);
    ds_list_delete(planet_team_buildings,index);
        
}