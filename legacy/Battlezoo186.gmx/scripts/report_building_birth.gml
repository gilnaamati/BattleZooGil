var v = argument0;


with obj_statcounter
{
    var current_player_stats = ds_map_find_value(game_stats, "player_" + string(v.team)); 
    var current_value = ds_map_find_value(current_player_stats,v.name + " built");
    ds_map_replace(current_player_stats,v.name + " built", current_value+1)    
    
    var current_value =  ds_map_find_value(current_player_stats,"buildings built")
    ds_map_replace(current_player_stats,"buildings built", current_value+1) 
   
    
    
}

with v.my_p
{
     
    var current_empty_buildings = ds_map_find_value(p_buildings,"0");
    var new_empty_buildings = current_empty_buildings - 1;
    ds_map_replace(p_buildings,"0",new_empty_buildings);
    var planet_team_buildings = ds_map_find_value(p_buildings,string(v.team))
    ds_list_add(planet_team_buildings,v.name);
        
}