

var grid = argument0
var ind_column = argument1;
var val_column = argument2;
var map = ds_map_create();

var index_x = ds_grid_value_x(grid,0,0,ds_grid_width(grid),0,ind_column);
var value_x = ds_grid_value_x(grid,0,0,ds_grid_width(grid),0,val_column);

for (var i = 1; i < ds_grid_height(grid); i++)
{
    var index = ds_grid_get(grid,index_x,i);
    var value = ds_grid_get(grid,value_x,i);
    
    //ds_map_add(map,index,value);
    
    //var new_sound = audio_create_stream(working_directory + "\sounds\bird_created.ogg")
    
    
    var new_sound = audio_create_stream(working_directory + "\sounds\" + value)
    
    //trace("woot!");
    //trace(value);
       
    ds_map_add(map,index,new_sound);

}

return map;