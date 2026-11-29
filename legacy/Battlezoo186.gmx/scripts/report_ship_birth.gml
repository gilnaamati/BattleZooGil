var v = argument0;
//var wf = global.gui_w;
//var hf = global.gui_h

with obj_statcounter
{
    var current_player_stats = ds_map_find_value(game_stats, "player_" + string(v.team)); 
    var current_value = ds_map_find_value(current_player_stats,v.name + " built");
    ds_map_replace(current_player_stats,v.name + " built", current_value+1)    
    
    var current_value =  ds_map_find_value(current_player_stats,"ships built")
    ds_map_replace(current_player_stats,"ships built", current_value+1) 
}