var m = argument0
var wf = global.gui_w;
var hf = global.gui_h

with m
{
    var x1p1 = ui_x_start * wf;
    var x1p2 = (1920 - ui_x_start - ui_w)*wf;
    var y1 = ui_y_start*hf;
    var y2 = (ui_y_start + ui_y_space) * hf;
    var y3 = (ui_y_start + ui_y_space * 2) * hf;
      
     
    draw_set_font(font_small);
    draw_set_halign(fa_left);
    
    var list_name1 = "supply" 
    var list_name2 = "usage"
     
    var text = "supply & usage"
      
    draw_text(x1p1,y1-text_h,text);
    draw_text(x1p2,y1-text_h,text);
           
    graph1 = ds_map_find_value(ds_map_find_value(game_stats,"player_1"),list_name1)
    graph2 = ds_map_find_value(ds_map_find_value(game_stats,"player_1"),list_name2)
    
    draw_graph_from_2_lists(x1p1,y1,ui_w * wf,ui_h*hf,graph1,graph2);
    
    graph1 = ds_map_find_value(ds_map_find_value(game_stats,"player_2"),list_name1)
    graph2 = ds_map_find_value(ds_map_find_value(game_stats,"player_2"),list_name2)
    
    draw_graph_from_2_lists(x1p2,y1,ui_w*wf,ui_h*hf,graph1,graph2);
    
    var list_name = "buildings" 
        
    draw_text(x1p1,y2-text_h,list_name);
    draw_text(x1p2,y2-text_h,list_name);
           
    graph = ds_map_find_value(ds_map_find_value(game_stats,"player_1"),list_name)
    
    draw_graph_from_list(x1p1,y2,ui_w*wf,ui_h*hf,graph);
    
    graph = ds_map_find_value(ds_map_find_value(game_stats,"player_2"),list_name)
    
    draw_graph_from_list(x1p2,y2,ui_w*wf,ui_h*hf,graph);
    
    var list_name = "ships" 
        
    draw_text(x1p1,y3-text_h,list_name);
    draw_text(x1p2,y3-text_h,list_name);
           
    graph = ds_map_find_value(ds_map_find_value(game_stats,"player_1"),list_name)
    
    draw_graph_from_list(x1p1,y3,ui_w*wf,ui_h*hf,graph);
    
    graph = ds_map_find_value(ds_map_find_value(game_stats,"player_2"),list_name)
    
    draw_graph_from_list(x1p2,y3,ui_w*wf,ui_h*hf,graph);
    
  
}