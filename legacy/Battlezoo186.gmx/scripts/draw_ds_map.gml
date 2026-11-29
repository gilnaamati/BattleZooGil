var x_start = argument0;
var y_start = argument1;
var map = argument2;
var map_h = ds_map_size(map);

var int_x = 100;
var int_y = 20;
var font = font_small;

draw_set_color(c_white);
draw_set_font(font);
draw_set_halign(fa_left)

var current_index = ds_map_find_first(map);
var index = current_index;
var value = ds_map_find_value(map,index);

for (var i = 0; i < map_h; i += 1)
{
  
        draw_text(x_start,          y_start + i * int_y,index);
        draw_text(x_start + int_x,  y_start + i * int_y,value);
        
        current_index = ds_map_find_next(map,current_index);
        index = current_index;
        value = ds_map_find_value(map,index);

}


draw_set_color(c_black);